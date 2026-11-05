import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { Test } from '@nestjs/testing';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { AppointmentReminderService } from './appointment-reminder.service';
import { AppointmentStatus } from './appointment-status.enum';
import { AppointmentsService } from './appointments.service';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentSeriesEntity } from './entities/appointment-series.entity';
import { AppointmentSpecialtyEntity } from './entities/appointment-specialty.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';

/**
 * Rescheduling has rules a generic field edit does not, and each of them is a thing that
 * silently went wrong before: a past appointment keeping its `completed` status and staying
 * in the wrong list, and a reminder that had already fired never firing again for the new
 * date.
 */
describe('AppointmentsService.rescheduleAppointment', () => {
  let service: AppointmentsService;
  let appointments: { save: jest.Mock; findOne: jest.Mock; createQueryBuilder: jest.Mock };
  let audit: { create: jest.Mock; save: jest.Mock };
  let appointment: Partial<AppointmentEntity>;

  const context = {
    userId: 'user-1',
    userEmail: 'carer@example.com',
    userFullName: 'Carer',
    ipAddress: null,
    userAgent: null,
  };

  beforeEach(async () => {
    appointment = {
      id: 'appt-1',
      profileId: 'profile-1',
      title: 'Cardiology follow-up',
      appointmentDate: new Date('2026-01-10T09:00:00.000Z'),
      status: AppointmentStatus.COMPLETED,
      reminderSent: true,
      notes: null,
      // The mapper reads these on the way out; without them every assertion fails on the
      // response rather than on the behaviour under test.
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    appointments = {
      save: jest.fn(async (value) => value),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    audit = { create: jest.fn((value) => value), save: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        { provide: getRepositoryToken(AppointmentEntity), useValue: appointments },
        { provide: getRepositoryToken(AppointmentSpecialtyEntity), useValue: { findOne: jest.fn() } },
        { provide: getRepositoryToken(AuditLogEntity), useValue: audit },
        // These tests are about rescheduling a single appointment; no series is involved.
        { provide: getRepositoryToken(AppointmentSeriesEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
        { provide: getRepositoryToken(ContactEntity), useValue: { findOne: jest.fn() } },
        // Only consulted when an appointment names an assignee; these tests never do.
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { findOne: jest.fn() } },
        { provide: ProfilesService, useValue: {} },
        { provide: S3StorageService, useValue: { isConfigured: () => false, buildPrivateImageUrl: jest.fn() } },
        { provide: AppointmentReminderService, useValue: { schedule: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(AppointmentsService);

    // The access check loads the row; the rules under test are what happens after.
    jest
      .spyOn(service as unknown as { requireWritableAppointment: (o: string, a: string) => Promise<unknown> }, 'requireWritableAppointment')
      .mockResolvedValue(appointment);
  });

  afterEach(() => jest.clearAllMocks());

  it('returns a completed appointment to upcoming', async () => {
    await service.rescheduleAppointment('user-1', 'appt-1', { appointmentDate: '2026-03-02T15:00:00.000Z' }, context);

    // Without this a rescheduled appointment stays filed under previous visits, showing a
    // future date in the past list.
    expect(appointment.status).toBe(AppointmentStatus.UPCOMING);
  });

  it('re-arms the reminder for the new date', async () => {
    await service.rescheduleAppointment('user-1', 'appt-1', { appointmentDate: '2026-03-02T15:00:00.000Z' }, context);

    // The old date's reminder was already spent. Leaving this true means nobody is told
    // about the new one.
    expect(appointment.reminderSent).toBe(false);
  });

  it('moves the appointment to the requested date', async () => {
    await service.rescheduleAppointment('user-1', 'appt-1', { appointmentDate: '2026-03-02T15:00:00.000Z' }, context);

    expect(appointment.appointmentDate?.toISOString()).toBe('2026-03-02T15:00:00.000Z');
  });

  it('refuses a reschedule to the same moment', async () => {
    await expect(
      service.rescheduleAppointment('user-1', 'appt-1', { appointmentDate: '2026-01-10T09:00:00.000Z' }, context),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(appointments.save).not.toHaveBeenCalled();
  });

  it('records the previous date in the audit trail', async () => {
    await service.rescheduleAppointment('user-1', 'appt-1', { appointmentDate: '2026-03-02T15:00:00.000Z' }, context);

    const calls = audit.create.mock.calls;
    const entry = calls[calls.length - 1]?.[0];
    expect(entry.action).toBe('reschedule_appointment');
    // "What was it before" is the question asked when a patient says they were not told.
    expect(entry.metadata.from).toBe('2026-01-10T09:00:00.000Z');
    expect(entry.metadata.to).toBe('2026-03-02T15:00:00.000Z');
  });

  it('appends the reason to the notes without discarding what was there', async () => {
    appointment.notes = 'Bring previous scans.';

    await service.rescheduleAppointment(
      'user-1',
      'appt-1',
      { appointmentDate: '2026-03-02T15:00:00.000Z', reason: 'Clinic closed' },
      context,
    );

    expect(appointment.notes).toContain('Bring previous scans.');
    expect(appointment.notes).toContain('Clinic closed');
  });
});
