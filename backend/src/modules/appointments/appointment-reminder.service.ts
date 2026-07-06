import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { EmailService } from '../notifications/email.service';
import { AppointmentStatus } from './appointment-status.enum';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentReminderJobEntity, AppointmentReminderJobStatus } from './entities/appointment-reminder-job.entity';

const REMINDER_LEAD_TIME_MS = 24 * 60 * 60 * 1000;
const POLL_INTERVAL_MS = 60 * 1000;
const INITIAL_POLL_DELAY_MS = 15 * 1000;
const FAILURE_BACKOFF_MS = 15 * 60 * 1000;
const PROCESSING_STALE_MS = 10 * 60 * 1000;
const BASE_RETRY_BACKOFF_MS = 5 * 60 * 1000;
const MAX_REMINDER_ATTEMPTS = 5;
const APPOINTMENT_REMINDER_EMAILS_ENABLED = false;
const TRANSIENT_DATABASE_ERROR_CODES = new Set([
  '08000',
  '08001',
  '08003',
  '08006',
  '57P01',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'ETIMEDOUT',
  'EAI_AGAIN',
]);

@Injectable()
export class AppointmentReminderService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AppointmentReminderService.name);
  private readonly env = getEnvironment();
  private interval: ReturnType<typeof setInterval> | null = null;
  private initialTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFailureAt = 0;
  private processing = false;

  constructor(
    @InjectRepository(AppointmentEntity)
    private readonly appointmentRepository: Repository<AppointmentEntity>,
    @InjectRepository(AppointmentReminderJobEntity)
    private readonly reminderJobRepository: Repository<AppointmentReminderJobEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly emailService: EmailService,
  ) {}

  onModuleInit() {
    this.initialTimer = setTimeout(() => void this.processDueReminders(), INITIAL_POLL_DELAY_MS);
    this.interval = setInterval(() => void this.processDueReminders(), POLL_INTERVAL_MS);
  }

  onModuleDestroy() {
    if (this.initialTimer) clearTimeout(this.initialTimer);
    if (this.interval) clearInterval(this.interval);
  }

  async scheduleAppointmentReminder(appointment: AppointmentEntity) {
    if (!this.isActiveReminderAppointment(appointment)) {
      await this.markJobSkipped(appointment.id, 'appointment_not_active');
      return;
    }

    const now = new Date();
    if (appointment.appointmentDate.getTime() <= now.getTime()) {
      await this.markJobSkipped(appointment.id, 'appointment_already_started');
      return;
    }

    const scheduledAt = new Date(Math.max(now.getTime(), appointment.appointmentDate.getTime() - REMINDER_LEAD_TIME_MS));
    const existing = await this.reminderJobRepository.findOne({ where: { appointmentId: appointment.id } });
    const job = existing ?? this.reminderJobRepository.create({ appointmentId: appointment.id });

    job.scheduledAt = scheduledAt;
    job.status = AppointmentReminderJobStatus.PENDING;
    job.attempts = 0;
    job.lockedAt = null;
    job.sentAt = null;
    job.lastError = null;
    await this.reminderJobRepository.save(job);
  }

  async cancelAppointmentReminder(appointmentId: string, reason = 'appointment_cancelled') {
    await this.markJobSkipped(appointmentId, reason);
  }

  private async processDueReminders() {
    if (this.processing) return;
    if (Date.now() - this.lastFailureAt < FAILURE_BACKOFF_MS) return;
    this.processing = true;

    try {
      const now = new Date();
      await this.recoverStaleProcessingJobs(now);

      const jobs = await this.reminderJobRepository.find({
        where: {
          status: AppointmentReminderJobStatus.PENDING,
          scheduledAt: LessThanOrEqual(now),
        },
        order: {
          scheduledAt: 'ASC',
        },
        take: 50,
      });

      for (const job of jobs) {
        await this.processReminderJob(job.id);
      }
      this.lastFailureAt = 0;
    } catch (error) {
      this.lastFailureAt = Date.now();
      if (this.isTransientDatabaseError(error)) {
        const code = this.getErrorCode(error);
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `Appointment reminder processing paused for ${Math.round(FAILURE_BACKOFF_MS / 60000)} minutes after a transient database connection failure${code ? ` (${code})` : ''}: ${message}`,
        );
        return;
      }

      this.logger.error('Appointment reminder processing failed.', error instanceof Error ? error.stack : String(error));
    } finally {
      this.processing = false;
    }
  }

  private async recoverStaleProcessingJobs(now: Date) {
    const staleBefore = new Date(now.getTime() - PROCESSING_STALE_MS);
    await this.reminderJobRepository.update(
      {
        status: AppointmentReminderJobStatus.PROCESSING,
        lockedAt: LessThan(staleBefore),
      },
      {
        status: AppointmentReminderJobStatus.PENDING,
        lockedAt: null,
        lastError: 'Recovered after stale processing lock.',
      },
    );
  }

  private async processReminderJob(jobId: string) {
    const now = new Date();
    const claim = await this.reminderJobRepository
      .createQueryBuilder()
      .update(AppointmentReminderJobEntity)
      .set({
        status: AppointmentReminderJobStatus.PROCESSING,
        attempts: () => '"attempts" + 1',
        lockedAt: now,
        lastError: null,
        updatedAt: now,
      })
      .where('id = :jobId', { jobId })
      .andWhere('status = :pending', { pending: AppointmentReminderJobStatus.PENDING })
      .execute();

    if (!claim.affected) return;

    const job = await this.reminderJobRepository.findOne({
      where: { id: jobId },
      relations: {
        appointment: {
          profile: {
            owner: {
              preferences: true,
            },
          },
        },
      },
    });

    if (!job) return;
    const appointment = job.appointment;

    if (!appointment || appointment.deletedAt) {
      await this.finishJob(job, AppointmentReminderJobStatus.SKIPPED, 'appointment_deleted');
      return;
    }

    if (!this.isActiveReminderAppointment(appointment)) {
      await this.finishJob(job, AppointmentReminderJobStatus.SKIPPED, 'appointment_not_active');
      return;
    }

    if (appointment.reminderSent) {
      await this.finishJob(job, AppointmentReminderJobStatus.SENT, null, new Date());
      return;
    }

    if (appointment.appointmentDate.getTime() <= Date.now()) {
      await this.finishJob(job, AppointmentReminderJobStatus.SKIPPED, 'appointment_already_started');
      return;
    }

    const owner = appointment.profile.owner;
    if (owner.preferences?.notificationSettings?.notify_appointment_reminders === false) {
      await this.finishJob(job, AppointmentReminderJobStatus.SKIPPED, 'notification_preference_disabled');
      return;
    }

    if (!APPOINTMENT_REMINDER_EMAILS_ENABLED) {
      await this.finishJob(job, AppointmentReminderJobStatus.SKIPPED, 'appointment_notifications_paused');
      return;
    }

    try {
      await this.emailService.sendAppointmentReminderEmail({
        to: owner.email,
        recipientName: owner.fullName,
        profileName: appointment.profile.fullName,
        appointmentTitle: appointment.title,
        appointmentDate: appointment.appointmentDate,
        doctorName: appointment.doctorName,
        location: appointment.location,
        appointmentUrl: `${this.env.frontendUrl}/appointments/${encodeURIComponent(appointment.id)}`,
      });

      await this.appointmentRepository.update(
        {
          id: appointment.id,
          reminderSent: false,
          deletedAt: IsNull(),
        },
        { reminderSent: true },
      );

      await this.finishJob(job, AppointmentReminderJobStatus.SENT, null, new Date());

      await this.auditLogRepository.save(this.auditLogRepository.create({
        userId: owner.id,
        userEmail: owner.email,
        userName: owner.fullName ?? owner.email,
        action: 'appointment_reminder_sent',
        resourceType: 'appointment',
        resourceId: appointment.id,
        profileId: appointment.profileId,
        metadata: {
          appointmentDate: appointment.appointmentDate.toISOString(),
          scheduledAt: job.scheduledAt.toISOString(),
          attempts: job.attempts,
        },
      }));
    } catch (error) {
      await this.handleReminderFailure(job, error);
    }
  }

  private async handleReminderFailure(job: AppointmentReminderJobEntity, error: unknown) {
    const message = this.formatErrorMessage(error);
    const attempts = Math.max(job.attempts, 1);
    if (attempts >= MAX_REMINDER_ATTEMPTS) {
      await this.finishJob(job, AppointmentReminderJobStatus.FAILED, message);
      this.logger.error(`Appointment reminder permanently failed for job ${job.id}: ${message}`);
      return;
    }

    const retryDelay = BASE_RETRY_BACKOFF_MS * attempts;
    await this.reminderJobRepository.update(job.id, {
      status: AppointmentReminderJobStatus.PENDING,
      scheduledAt: new Date(Date.now() + retryDelay),
      lockedAt: null,
      lastError: message,
    });
    this.logger.warn(`Appointment reminder failed for job ${job.id}; retry ${attempts + 1}/${MAX_REMINDER_ATTEMPTS} scheduled.`);
  }

  private async finishJob(
    job: AppointmentReminderJobEntity,
    status: AppointmentReminderJobStatus,
    lastError: string | null,
    sentAt: Date | null = null,
  ) {
    await this.reminderJobRepository.update(job.id, {
      status,
      lockedAt: null,
      lastError,
      sentAt,
    });
  }

  private async markJobSkipped(appointmentId: string, reason: string) {
    await this.reminderJobRepository.update(
      {
        appointmentId,
        status: AppointmentReminderJobStatus.PENDING,
      },
      {
        status: AppointmentReminderJobStatus.SKIPPED,
        lockedAt: null,
        lastError: reason,
      },
    );
  }

  private isActiveReminderAppointment(appointment: Pick<AppointmentEntity, 'status' | 'deletedAt'>) {
    return !appointment.deletedAt && [AppointmentStatus.UPCOMING, AppointmentStatus.PENDING].includes(appointment.status);
  }

  private formatErrorMessage(error: unknown) {
    if (error instanceof Error) return error.message.slice(0, 1000);
    return String(error).slice(0, 1000);
  }

  private isTransientDatabaseError(error: unknown): boolean {
    const code = this.getErrorCode(error);
    if (code && TRANSIENT_DATABASE_ERROR_CODES.has(code)) {
      return true;
    }

    const message = error instanceof Error ? error.message : String(error);
    return /connection terminated|connect econnrefused|connect etimedout|getaddrinfo enotfound|timeout|network/i.test(message);
  }

  private getErrorCode(error: unknown): string | null {
    if (!error || typeof error !== 'object') {
      return null;
    }

    const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
    if (code) {
      return code;
    }

    if ('cause' in error) {
      return this.getErrorCode((error as { cause?: unknown }).cause);
    }

    return null;
  }
}
