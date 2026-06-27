import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, In, IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { EmailService } from '../notifications/email.service';
import { AppointmentStatus } from './appointment-status.enum';
import { AppointmentEntity } from './entities/appointment.entity';

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;
const POLL_INTERVAL_MS = 60 * 1000;
const INITIAL_POLL_DELAY_MS = 15 * 1000;
const FAILURE_BACKOFF_MS = 15 * 60 * 1000;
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

  private async processDueReminders() {
    if (this.processing) return;
    if (Date.now() - this.lastFailureAt < FAILURE_BACKOFF_MS) return;
    this.processing = true;

    try {
      const now = new Date();
      const windowEnd = new Date(now.getTime() + REMINDER_WINDOW_MS);
      const appointments = await this.appointmentRepository.find({
        where: {
          appointmentDate: Between(now, windowEnd),
          reminderSent: false,
          status: In([AppointmentStatus.UPCOMING, AppointmentStatus.PENDING]),
          deletedAt: IsNull(),
        },
        relations: {
          profile: {
            owner: true,
          },
        },
        order: {
          appointmentDate: 'ASC',
        },
        take: 100,
      });

      for (const appointment of appointments) {
        await this.sendReminder(appointment);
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

  private async sendReminder(appointment: AppointmentEntity) {
    const claim = await this.appointmentRepository.update(
      {
        id: appointment.id,
        reminderSent: false,
        status: In([AppointmentStatus.UPCOMING, AppointmentStatus.PENDING]),
        deletedAt: IsNull(),
      },
      { reminderSent: true },
    );
    if (!claim.affected) return;

    try {
      const owner = appointment.profile.owner;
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

      await this.auditLogRepository.save(this.auditLogRepository.create({
        userId: owner.id,
        userEmail: owner.email,
        userName: owner.fullName ?? owner.email,
        action: 'appointment_reminder_sent',
        resourceType: 'appointment',
        resourceId: appointment.id,
        profileId: appointment.profileId,
        metadata: { appointmentDate: appointment.appointmentDate.toISOString() },
      }));
    } catch (error) {
      await this.appointmentRepository.update(appointment.id, { reminderSent: false });
      this.logger.warn(`Appointment reminder failed for ${appointment.id}; it will be retried.`);
    }
  }
}
