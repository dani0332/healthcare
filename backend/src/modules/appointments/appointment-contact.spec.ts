import { BadRequestException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { AppointmentReminderService } from './appointment-reminder.service';
import { AppointmentStatus } from './appointment-status.enum';
import { AppointmentsService } from './appointments.service';
import { mapAppointmentEntity } from './appointments.mapper';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentSeriesEntity } from './entities/appointment-series.entity';
import { AppointmentSpecialtyEntity } from './entities/appointment-specialty.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';

/**
 * Attaching a contact to an appointment.
 *
 * The id comes from the browser, so the test that matters is the one that refuses a contact
 * belonging to a different care profile: nothing about the request distinguishes a genuine
 * choice from a guessed uuid, and the appointment page renders whatever it is handed.
 */
describe('appointment contacts', () => {
  let service: AppointmentsService;
  let appointments: { create: jest.Mock; save: jest.Mock; findOne: jest.Mock; createQueryBuilder: jest.Mock };
  let contacts: { findOne: jest.Mock };
  let appointment: Partial<AppointmentEntity>;

  const context = {
    userId: 'user-1',
    userEmail: 'carer@example.com',
    userFullName: 'Carer',
    ipAddress: null,
    userAgent: null,
  };

  const contactRow = {
    id: 'contact-1',
    profileId: 'profile-1',
    firstName: 'Maria',
    lastName: 'Cannon',
    organization: 'City Heart Center',
    title: 'Cardiology scheduler',
    phone: '+1 555 0101',
    email: 'maria@example.com',
    category: 'medical',
  } as unknown as ContactEntity;

  beforeEach(async () => {
    appointment = {
      id: 'appt-1',
      profileId: 'profile-1',
      title: 'Cardiology follow-up',
      appointmentDate: new Date('2026-01-10T09:00:00.000Z'),
      status: AppointmentStatus.UPCOMING,
      reminderSent: false,
      contactId: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    appointments = {
      create: jest.fn((value) => value),
      save: jest.fn(async (value) => value),
      findOne: jest.fn(),
      createQueryBuilder: jest.fn(),
    };
    contacts = { findOne: jest.fn(async () => contactRow) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AppointmentsService,
        { provide: getRepositoryToken(AppointmentEntity), useValue: appointments },
        { provide: getRepositoryToken(AppointmentSpecialtyEntity), useValue: { findOne: jest.fn() } },
        { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
        { provide: getRepositoryToken(AppointmentSeriesEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
        { provide: getRepositoryToken(ContactEntity), useValue: contacts },
        // Only consulted when an appointment names an assignee; these tests never do.
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { findOne: jest.fn() } },
        { provide: ProfilesService, useValue: { requireProfilePermission: jest.fn(async () => ({ id: 'profile-1' })) } },
        { provide: S3StorageService, useValue: { isConfigured: () => false, buildPrivateImageUrl: jest.fn() } },
        { provide: AppointmentReminderService, useValue: { scheduleAppointmentReminder: jest.fn() } },
      ],
    }).compile();

    service = moduleRef.get(AppointmentsService);

    jest
      .spyOn(
        service as unknown as { requireWritableAppointment: (o: string, a: string) => Promise<unknown> },
        'requireWritableAppointment',
      )
      .mockResolvedValue(appointment);
    jest
      .spyOn(
        service as unknown as { requireAccessibleAppointment: (o: string, a: string) => Promise<unknown> },
        'requireAccessibleAppointment',
      )
      .mockImplementation(async () => appointment);
  });

  afterEach(() => jest.clearAllMocks());

  describe('creating', () => {
    it('stores the chosen contact', async () => {
      await service.createAppointment(
        'user-1',
        { profileId: 'profile-1', title: 'Cardiology follow-up', appointmentDate: '2026-02-01T09:00:00.000Z', contactId: 'contact-1' },
        context,
      );

      expect(appointments.create).toHaveBeenCalledWith(expect.objectContaining({ contactId: 'contact-1' }));
    });

    it('looks the contact up against the profile the appointment is on', async () => {
      await service.createAppointment(
        'user-1',
        { profileId: 'profile-1', title: 'Cardiology follow-up', appointmentDate: '2026-02-01T09:00:00.000Z', contactId: 'contact-1' },
        context,
      );

      // Scoping the lookup is the whole protection: without `profileId` in the where clause
      // any contact id in the database would be accepted.
      expect(contacts.findOne).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ id: 'contact-1', profileId: 'profile-1' }) }),
      );
    });

    it('refuses a contact that is not on this care profile', async () => {
      contacts.findOne.mockResolvedValue(null);

      await expect(
        service.createAppointment(
          'user-1',
          { profileId: 'profile-1', title: 'Cardiology follow-up', appointmentDate: '2026-02-01T09:00:00.000Z', contactId: 'someone-elses' },
          context,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);

      expect(appointments.save).not.toHaveBeenCalled();
    });

    it('leaves the contact empty when none was chosen', async () => {
      await service.createAppointment(
        'user-1',
        { profileId: 'profile-1', title: 'Cardiology follow-up', appointmentDate: '2026-02-01T09:00:00.000Z' },
        context,
      );

      expect(contacts.findOne).not.toHaveBeenCalled();
      expect(appointments.create).toHaveBeenCalledWith(expect.objectContaining({ contactId: null }));
    });
  });

  describe('editing', () => {
    it('attaches a contact to an appointment that had none', async () => {
      await service.updateAppointment('user-1', 'appt-1', { contactId: 'contact-1' }, context);

      expect(appointment.contactId).toBe('contact-1');
    });

    it('clears the contact when sent null', async () => {
      appointment.contactId = 'contact-1';

      await service.updateAppointment('user-1', 'appt-1', { contactId: null }, context);

      // Distinct from omitting the field: "remove the contact" has to be expressible.
      expect(appointment.contactId).toBeNull();
    });

    it('leaves the contact alone when the field is omitted', async () => {
      appointment.contactId = 'contact-1';

      await service.updateAppointment('user-1', 'appt-1', { title: 'Renamed' }, context);

      expect(appointment.contactId).toBe('contact-1');
    });

    it('drops the contact when the appointment moves to another care profile', async () => {
      appointment.contactId = 'contact-1';

      await service.updateAppointment('user-1', 'appt-1', { profileId: 'profile-2' }, context);

      // The contact belongs to the circle being left behind; carrying it across would show
      // it to a circle that was never given it.
      expect(appointment.contactId).toBeNull();
    });
  });

  describe('what the appointment reports', () => {
    it('carries a name and a number so the page need not fetch the contact', () => {
      const mapped = mapAppointmentEntity({ ...(appointment as AppointmentEntity), contactId: 'contact-1', contact: contactRow });

      expect(mapped.contactId).toBe('contact-1');
      expect(mapped.contact).toEqual(expect.objectContaining({ name: 'Maria Cannon', phone: '+1 555 0101' }));
    });

    it('falls back to the organisation when the contact is a place rather than a person', () => {
      const organisation = { ...contactRow, firstName: '', lastName: null } as unknown as ContactEntity;

      const mapped = mapAppointmentEntity({ ...(appointment as AppointmentEntity), contact: organisation });

      expect(mapped.contact?.name).toBe('City Heart Center');
    });

    it('reports no contact rather than an empty object when none is attached', () => {
      const mapped = mapAppointmentEntity({ ...(appointment as AppointmentEntity), contact: null });

      expect(mapped.contact).toBeNull();
      expect(mapped.contactId).toBeNull();
    });
  });
});
