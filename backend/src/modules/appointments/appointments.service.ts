import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThanOrEqual, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { BufferedUploadFile } from '../storage/types';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { AppointmentSeriesEntity } from './entities/appointment-series.entity';
import { describeRecurrence, expandRecurrence, InvalidRecurrenceError, type RecurrenceRule } from './recurrence';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { UpcomingAppointmentsQueryDto } from './dto/upcoming-appointments-query.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { AppointmentReminderService } from './appointment-reminder.service';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentSpecialtyEntity } from './entities/appointment-specialty.entity';
import { mapAppointmentEntity } from './appointments.mapper';
import { AppointmentStatus } from './appointment-status.enum';

type AppointmentAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const MAX_APPOINTMENT_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function sanitizeAttachmentFilename(name: string) {
  const safe = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim();
  return safe.slice(0, 180) || 'appointment-file';
}

function validateAttachmentFile(file: BufferedUploadFile | undefined) {
  if (!file) {
    throw new BadRequestException('Please choose a file to upload.');
  }
  if (file.size <= 0) {
    throw new BadRequestException('The selected file is empty.');
  }
  if (file.size > MAX_APPOINTMENT_ATTACHMENT_BYTES) {
    throw new BadRequestException('Attachment must be under 10MB.');
  }
  return file;
}

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function parseIsoDate(value: string, field: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  return parsed;
}

@Injectable()
export class AppointmentsService {
  constructor(
    @InjectRepository(AppointmentEntity)
    private readonly appointmentRepository: Repository<AppointmentEntity>,
    @InjectRepository(AppointmentSpecialtyEntity)
    private readonly specialtyRepository: Repository<AppointmentSpecialtyEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
    private readonly storageService: S3StorageService,
    private readonly appointmentReminderService: AppointmentReminderService,
    @InjectRepository(AppointmentSeriesEntity)
    private readonly seriesRepository: Repository<AppointmentSeriesEntity>,
    @InjectRepository(ContactEntity)
    private readonly contactRepository: Repository<ContactEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleMemberRepository: Repository<CareCircleMemberEntity>,
  ) {}

  async listAppointments(ownerId: string, query: ListAppointmentsQueryDto, context: AppointmentAuditContext) {
    const accessibleProfile = query.profileId ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'appointments.view') : null;
    const builder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.profile', 'profile')
      .leftJoinAndSelect('appointment.contact', 'contact')
      .leftJoinAndSelect('appointment.assignedMember', 'assignedMember')
      .where(accessibleProfile ? 'appointment.profileId = :profileId' : 'profile.ownerId = :ownerId', accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId })
      .andWhere('appointment.deletedAt IS NULL');

    if (query.from) {
      builder.andWhere('appointment.appointmentDate >= :from', { from: query.from });
    }

    if (query.to) {
      builder.andWhere('appointment.appointmentDate <= :to', { to: query.to });
    }

    const appointments = await builder
      .orderBy('appointment.appointmentDate', 'ASC')
      .addOrderBy('appointment.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'list_appointments',
      resourceType: 'appointment',
      profileId: query.profileId ?? null,
      metadata: {
        count: appointments.length,
        from: query.from ?? null,
        to: query.to ?? null,
      },
    });

    return appointments.map((appointment) => mapAppointmentEntity(appointment, this.storageService));
  }

  async searchSpecialties(rawQuery?: string) {
    const query = rawQuery?.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US') ?? '';
    const builder = this.specialtyRepository.createQueryBuilder('specialty');
    if (query) {
      builder.where('specialty.normalized_name ILIKE :query', { query: `%${query.replace(/[\\%_]/g, '\\$&')}%` });
    }
    const records = await builder.orderBy('specialty.name', 'ASC').limit(30).getMany();
    return { items: records.map((record) => ({ id: record.id, name: record.name })) };
  }

  async getUpcomingAppointments(ownerId: string, query: UpcomingAppointmentsQueryDto, context: AppointmentAuditContext) {
    const accessibleProfile = query.profileId ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'appointments.view') : null;
    const nowIso = query.from ?? new Date().toISOString();
    const builder = this.appointmentRepository
      .createQueryBuilder('appointment')
      .leftJoinAndSelect('appointment.profile', 'profile')
      .leftJoinAndSelect('appointment.contact', 'contact')
      .leftJoinAndSelect('appointment.assignedMember', 'assignedMember')
      .where(accessibleProfile ? 'appointment.profileId = :profileId' : 'profile.ownerId = :ownerId', accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId })
      .andWhere('appointment.deletedAt IS NULL')
      .andWhere('appointment.status IN (:...activeStatuses)', {
        activeStatuses: [AppointmentStatus.UPCOMING, AppointmentStatus.PENDING],
      })
      .andWhere('appointment.appointmentDate >= :from', { from: nowIso });

    if (query.to) {
      builder.andWhere('appointment.appointmentDate <= :to', { to: query.to });
    }

    const appointments = await builder
      .orderBy('appointment.appointmentDate', 'ASC')
      .take(query.limit ?? 5)
      .getMany();

    await this.logAudit(context, {
      action: 'list_upcoming_appointments',
      resourceType: 'appointment',
      profileId: query.profileId ?? null,
      metadata: {
        count: appointments.length,
        from: nowIso,
        to: query.to ?? null,
        limit: query.limit ?? 5,
      },
    });

    return appointments.map((appointment) => mapAppointmentEntity(appointment, this.storageService));
  }

  async getAppointment(ownerId: string, appointmentId: string, context: AppointmentAuditContext) {
    const appointment = await this.requireAccessibleAppointment(ownerId, appointmentId);

    await this.logAudit(context, {
      action: 'view_appointment',
      resourceType: 'appointment',
      resourceId: appointment.id,
      profileId: appointment.profileId,
    });

    return mapAppointmentEntity(appointment, this.storageService);
  }

  /**
   * Creates the rule and every appointment it produces.
   *
   * The occurrences are saved in one go so a failure part-way cannot leave a series with
   * half its visits missing and no indication that anything went wrong.
   */
  private async createSeries(
    ownerId: string,
    dto: CreateAppointmentDto,
    template: AppointmentEntity,
    context: AppointmentAuditContext,
  ) {
    const rule: RecurrenceRule = {
      frequency: dto.recurrence!.frequency,
      interval: dto.recurrence!.interval ?? 1,
      count: dto.recurrence!.count ?? null,
      until: dto.recurrence!.until ? parseIsoDate(dto.recurrence!.until, 'recurrence.until') : null,
    };

    let dates: Date[];
    try {
      dates = expandRecurrence(template.appointmentDate, rule);
    } catch (error) {
      // The rule came from a person, so the reason it was rejected belongs in the response.
      if (error instanceof InvalidRecurrenceError) throw new BadRequestException(error.message);
      throw error;
    }

    const series = await this.seriesRepository.save(
      this.seriesRepository.create({
        profileId: dto.profileId,
        frequency: rule.frequency,
        interval: rule.interval,
        untilDate: rule.until ?? null,
        occurrenceCount: rule.count ?? null,
      }),
    );

    const occurrences = dates.map((date) =>
      this.appointmentRepository.create({
        ...template,
        id: undefined,
        appointmentDate: date,
        seriesId: series.id,
        detachedFromSeries: false,
      }),
    );

    const saved = await this.appointmentRepository.save(occurrences);

    // Reminders are scheduled per occurrence, the same as a one-off appointment.
    for (const occurrence of saved) {
      const hydrated = await this.requireAccessibleAppointment(ownerId, occurrence.id);
      await this.appointmentReminderService.scheduleAppointmentReminder(hydrated);
    }

    await this.logAudit(context, {
      action: 'create_appointment_series',
      resourceType: 'appointment',
      resourceId: series.id,
      profileId: dto.profileId,
      metadata: {
        title: template.title,
        recurrence: describeRecurrence(rule),
        occurrences: saved.length,
        firstDate: saved[0]?.appointmentDate?.toISOString() ?? null,
        lastDate: saved[saved.length - 1]?.appointmentDate?.toISOString() ?? null,
      },
    });

    const first = await this.requireAccessibleAppointment(ownerId, saved[0].id);
    return mapAppointmentEntity(first, this.storageService);
  }

  async createAppointment(ownerId: string, dto: CreateAppointmentDto, context: AppointmentAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'appointments.add');
    const title = dto.title.trim();
    if (!title) {
      throw new BadRequestException('Please enter an appointment title.');
    }

    const specialty = dto.specialtyId ? await this.requireSpecialty(dto.specialtyId) : null;
    const contact = dto.contactId ? await this.requireProfileContact(dto.profileId, dto.contactId) : null;
    const assignee = dto.assignedMemberId ? await this.requireCircleMember(dto.profileId, dto.assignedMemberId) : null;
    const appointment = this.appointmentRepository.create({
      profileId: dto.profileId,
      title,
      doctorName: normalizeText(dto.doctorName),
      specialty: specialty?.name ?? normalizeText(dto.specialty),
      specialtyId: specialty?.id ?? null,
      contactId: contact?.id ?? null,
      assignedMemberId: assignee?.id ?? null,
      location: normalizeText(dto.location),
      appointmentDate: parseIsoDate(dto.appointmentDate, 'appointmentDate'),
      notes: normalizeText(dto.notes),
      reminderSent: false,
      status: dto.status ?? AppointmentStatus.UPCOMING,
    });

    // A repeating appointment is a series plus real occurrence rows. Each occurrence is an
    // ordinary appointment, so status, notes, attachments and reminders all keep working on
    // it without any of that code knowing series exist.
    if (dto.recurrence) {
      return this.createSeries(ownerId, dto, appointment, context);
    }

    const saved = await this.appointmentRepository.save(appointment);
    const hydrated = await this.requireAccessibleAppointment(ownerId, saved.id);
    await this.appointmentReminderService.scheduleAppointmentReminder(hydrated);

    await this.logAudit(context, {
      action: 'create_appointment',
      resourceType: 'appointment',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        title: hydrated.title,
        appointmentDate: hydrated.appointmentDate.toISOString(),
        status: hydrated.status,
      },
    });

    return mapAppointmentEntity(hydrated, this.storageService);
  }

  async updateAppointment(ownerId: string, appointmentId: string, dto: UpdateAppointmentDto, context: AppointmentAuditContext) {
    const appointment = await this.requireWritableAppointment(ownerId, appointmentId);

    if (dto.profileId && dto.profileId !== appointment.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'appointments.edit');
      appointment.profileId = dto.profileId;
      // The contact and the assignee belonged to the profile this appointment is leaving.
      // Carrying either across would show one circle somebody who belongs to another, so
      // both are dropped unless this same request names a replacement.
      appointment.contactId = null;
      appointment.assignedMemberId = null;
    }

    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) {
        throw new BadRequestException('Please enter an appointment title.');
      }
      appointment.title = title;
    }

    if (dto.doctorName !== undefined) {
      appointment.doctorName = normalizeText(dto.doctorName);
    }

    if (dto.specialtyId !== undefined) {
      const specialty = await this.requireSpecialty(dto.specialtyId);
      appointment.specialtyId = specialty.id;
      appointment.specialty = specialty.name;
    } else if (dto.specialty !== undefined) {
      appointment.specialtyId = null;
      appointment.specialty = normalizeText(dto.specialty);
    }

    if (dto.location !== undefined) {
      appointment.location = normalizeText(dto.location);
    }

    if (dto.contactId !== undefined) {
      // Checked against the profile the appointment ends up on, which the move above may
      // already have changed; a contact valid for the old profile need not be for the new.
      appointment.contactId = dto.contactId
        ? (await this.requireProfileContact(appointment.profileId, dto.contactId)).id
        : null;
    }

    if (dto.assignedMemberId !== undefined) {
      appointment.assignedMemberId = dto.assignedMemberId
        ? (await this.requireCircleMember(appointment.profileId, dto.assignedMemberId)).id
        : null;
    }

    if (dto.appointmentDate !== undefined) {
      appointment.appointmentDate = parseIsoDate(dto.appointmentDate, 'appointmentDate');
      appointment.reminderSent = false;
    }

    if (dto.notes !== undefined) {
      appointment.notes = normalizeText(dto.notes);
    }

    if (dto.status !== undefined) {
      appointment.status = dto.status;
      if ([AppointmentStatus.UPCOMING, AppointmentStatus.PENDING].includes(dto.status)) {
        appointment.reminderSent = false;
      }
    }

    const saved = await this.appointmentRepository.save(appointment);
    const hydrated = await this.requireAccessibleAppointment(ownerId, saved.id);
    await this.appointmentReminderService.scheduleAppointmentReminder(hydrated);

    await this.logAudit(context, {
      action: 'update_appointment',
      resourceType: 'appointment',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        title: hydrated.title,
        appointmentDate: hydrated.appointmentDate.toISOString(),
        status: hydrated.status,
      },
    });

    return mapAppointmentEntity(hydrated, this.storageService);
  }

  /**
   * Moves an appointment to a new date and puts it back in the upcoming list.
   *
   * Separate from `updateAppointment` because rescheduling has rules a generic field edit
   * does not: the appointment returns to `upcoming` whatever it was before, the reminder is
   * re-armed so the new date actually notifies, and the old date is preserved in the audit
   * trail. Editing the date through the generic path would silently leave a past appointment
   * marked completed, sitting in the wrong list with its reminder already spent.
   *
   * Cancelled appointments can be rescheduled too — "we cancelled, let us rebook" is the
   * common case, and forcing the user to recreate the appointment loses its history and
   * attachments.
   */
  async rescheduleAppointment(
    ownerId: string,
    appointmentId: string,
    dto: RescheduleAppointmentDto,
    context: AppointmentAuditContext,
  ) {
    const appointment = await this.requireWritableAppointment(ownerId, appointmentId);
    const previousDate = appointment.appointmentDate;
    const nextDate = parseIsoDate(dto.appointmentDate, 'appointmentDate');

    if (previousDate && nextDate.getTime() === previousDate.getTime()) {
      throw new BadRequestException('Pick a different date and time to reschedule to.');
    }

    appointment.appointmentDate = nextDate;
    appointment.status = AppointmentStatus.UPCOMING;
    // Re-armed deliberately: the reminder for the old date has already been spent, and
    // without this the new date would never notify anyone.
    appointment.reminderSent = false;

    if (dto.reason) {
      const stamp = previousDate ? previousDate.toISOString() : 'an earlier date';
      const note = `Rescheduled from ${stamp}: ${dto.reason}`;
      appointment.notes = appointment.notes ? `${appointment.notes}

${note}` : note;
    }

    const saved = await this.appointmentRepository.save(appointment);

    await this.logAudit(context, {
      action: 'reschedule_appointment',
      resourceType: 'appointment',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        from: previousDate?.toISOString() ?? null,
        to: saved.appointmentDate?.toISOString() ?? null,
        reason: dto.reason ?? null,
      },
    });

    return mapAppointmentEntity(saved, this.storageService);
  }

  async uploadAppointmentAttachment(ownerId: string, appointmentId: string, file: BufferedUploadFile | undefined, context: AppointmentAuditContext) {
    const appointment = await this.requireWritableAppointment(ownerId, appointmentId);
    const uploadFile = validateAttachmentFile(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Appointment attachment storage is not configured.');
    }

    if (appointment.attachmentKey) {
      await this.storageService.destroyRawFile(appointment.attachmentKey);
    }

    const originalname = sanitizeAttachmentFilename(uploadFile.originalname);
    const upload = await this.storageService.uploadPrivateRawFile(
      { ...uploadFile, originalname },
      `${ownerId}/${appointment.profileId}/appointments`,
      `appointment-${appointment.id}`,
    );

    appointment.attachmentKey = upload.publicId;
    appointment.attachmentFilename = originalname;
    appointment.attachmentMimeType = uploadFile.mimetype || 'application/octet-stream';
    appointment.attachmentSize = String(upload.bytes ?? uploadFile.size);

    const saved = await this.appointmentRepository.save(appointment);

    await this.logAudit(context, {
      action: 'upload_appointment_attachment',
      resourceType: 'appointment',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { filename: originalname, bytes: upload.bytes ?? uploadFile.size },
    });

    return mapAppointmentEntity(saved, this.storageService);
  }

  /**
   * Removes one appointment, or the rest of its series.
   *
   * `scope: 'series'` deletes this occurrence and every later one, never the past: visits
   * that already happened are history, and a caregiver ending a repeating course should not
   * erase the record that the earlier ones took place. Occurrences that were edited on their
   * own are left alone for the same reason — somebody deliberately moved them.
   */
  async deleteAppointment(
    ownerId: string,
    appointmentId: string,
    context: AppointmentAuditContext,
    scope: 'occurrence' | 'series' = 'occurrence',
  ) {
    const appointment = await this.requireWritableAppointment(ownerId, appointmentId, 'appointments.delete');

    if (scope === 'series' && appointment.seriesId) {
      const later = await this.appointmentRepository.find({
        where: {
          seriesId: appointment.seriesId,
          detachedFromSeries: false,
          appointmentDate: MoreThanOrEqual(appointment.appointmentDate),
          deletedAt: IsNull(),
        },
        select: { id: true },
      });

      const ids = Array.from(new Set([appointment.id, ...later.map((row) => row.id)]));
      await this.appointmentRepository.softDelete(ids);
      for (const id of ids) {
        await this.appointmentReminderService.cancelAppointmentReminder(id, 'appointment_deleted');
      }

      await this.logAudit(context, {
        action: 'delete_appointment_series',
        resourceType: 'appointment',
        resourceId: appointment.seriesId,
        profileId: appointment.profileId,
        metadata: { title: appointment.title, removed: ids.length },
      });

      return {
        message:
          ids.length === 1
            ? 'Appointment deleted successfully.'
            : `${ids.length} appointments in this series were deleted.`,
      };
    }

    await this.appointmentRepository.softDelete(appointment.id);
    await this.appointmentReminderService.cancelAppointmentReminder(appointment.id, 'appointment_deleted');

    await this.logAudit(context, {
      action: 'delete_appointment',
      resourceType: 'appointment',
      resourceId: appointment.id,
      profileId: appointment.profileId,
      metadata: {
        title: appointment.title,
        appointmentDate: appointment.appointmentDate.toISOString(),
      },
    });

    return { message: 'Appointment deleted successfully.' };
  }

  private async requireAccessibleAppointment(ownerId: string, appointmentId: string) {
    const appointment = await this.appointmentRepository.findOne({
      where: {
        id: appointmentId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
        contact: true,
        assignedMember: true,
      },
    });

    if (!appointment) {
      throw new NotFoundException('Appointment not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, appointment.profileId, 'appointments.view');
    return appointment;
  }

  private async requireWritableAppointment(ownerId: string, appointmentId: string, permission = 'appointments.edit') {
    const appointment = await this.requireAccessibleAppointment(ownerId, appointmentId);
    await this.profilesService.requireProfilePermission(ownerId, appointment.profileId, permission);
    return appointment;
  }

  private async requireSpecialty(specialtyId: string) {
    const specialty = await this.specialtyRepository.findOne({ where: { id: specialtyId } });
    if (!specialty) throw new BadRequestException('Please select a valid specialty.');
    return specialty;
  }

  /**
   * Checks the contact is one this care profile may attach.
   *
   * The id arrives from the client, so without this an appointment could be pointed at any
   * contact in the database. Requiring the contact to be linked to the same profile keeps
   * the details in front of the care circle that was already given them — every role that
   * can see an appointment can see that profile's contacts, and none can see another
   * profile's.
   */
  private async requireProfileContact(profileId: string, contactId: string) {
    const contact = await this.contactRepository.findOne({
      where: { id: contactId, profileId, deletedAt: IsNull() },
    });

    if (!contact) {
      throw new BadRequestException('Please choose a contact linked to this care profile.');
    }

    return contact;
  }

  /**
   * One active member of this care profile's circle.
   *
   * Scoped to the profile for the same reason the contact lookup is: an id from another
   * family's circle must not be assignable here. Pending invitations are excluded -- being
   * asked to join is not the same as being able to take somebody to an appointment.
   */
  private async requireCircleMember(profileId: string, memberId: string) {
    const member = await this.circleMemberRepository.findOne({
      where: { id: memberId, profileId, status: CircleMemberStatus.ACTIVE },
    });

    if (!member) {
      throw new BadRequestException('Please choose someone from this care circle.');
    }

    return member;
  }

  private async logAudit(
    context: AppointmentAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      profileId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userFullName ?? context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: payload.profileId ?? null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
