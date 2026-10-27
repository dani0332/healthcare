import { NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { UserEntity } from '../users/entities/user.entity';
import { AppointmentStatus } from './appointment-status.enum';
import { CalendarFeedService } from './calendar-feed.service';
import { AppointmentEntity } from './entities/appointment.entity';

function appointment(overrides: Partial<AppointmentEntity> = {}) {
  return {
    id: '11111111-1111-1111-1111-111111111111',
    title: 'Cardiology follow-up',
    appointmentDate: new Date('2026-03-02T15:00:00.000Z'),
    status: AppointmentStatus.UPCOMING,
    location: 'City Hospital, 4th floor',
    doctorName: 'Dr Chen',
    notes: 'Blood sugar has been running high; bring the log.',
    updatedAt: new Date('2026-02-01T00:00:00.000Z'),
    profile: { id: 'profile-1', fullName: 'Margaret Reed' },
    ...overrides,
  } as unknown as AppointmentEntity;
}

/**
 * The subscribable calendar feed.
 *
 * Its URL is its credential — a calendar application refreshes with no session — so the
 * tests that matter are about what the token protects, what the document discloses, and
 * whether a calendar can keep an entry in step with an appointment that moves.
 */
describe('CalendarFeedService', () => {
  let service: CalendarFeedService;
  let users: { findOne: jest.Mock; update: jest.Mock };
  let appointments: { createQueryBuilder: jest.Mock };
  let rows: AppointmentEntity[];

  beforeEach(async () => {
    process.env.FRONTEND_URL = 'https://staging.getwelluna.com';
    rows = [appointment()];

    users = {
      findOne: jest.fn(async () => ({ id: 'user-1', fullName: 'Dana', calendarFeedToken: 'tok', calendarFeedTokenCreatedAt: null })),
      update: jest.fn(),
    };
    appointments = {
      createQueryBuilder: jest.fn(() => ({
        innerJoin: jest.fn().mockReturnThis(),
        addSelect: jest.fn().mockReturnThis(),
        leftJoin: jest.fn().mockReturnThis(),
        where: jest.fn().mockReturnThis(),
        andWhere: jest.fn().mockReturnThis(),
        orderBy: jest.fn().mockReturnThis(),
        getMany: jest.fn(async () => rows),
      })),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        CalendarFeedService,
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: getRepositoryToken(AppointmentEntity), useValue: appointments },
      ],
    }).compile();

    service = moduleRef.get(CalendarFeedService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('the subscription URL', () => {
    it('issues a token on first use', async () => {
      users.findOne.mockResolvedValue({ id: 'user-1', calendarFeedToken: null, calendarFeedTokenCreatedAt: null });

      const subscription = await service.getSubscription('user-1');

      expect(users.update).toHaveBeenCalledWith(
        { id: 'user-1' },
        expect.objectContaining({ calendarFeedToken: expect.stringMatching(/^[0-9a-f]{64}$/) }),
      );
      expect(subscription.url).toMatch(/^https:\/\/staging\.getwelluna\.com\/api\/v1\/calendar\/[0-9a-f]{64}\.ics$/);
    });

    it('reuses the existing token rather than invalidating every subscription', async () => {
      const subscription = await service.getSubscription('user-1');

      // Reading the panel must not revoke the calendars already subscribed.
      expect(users.update).not.toHaveBeenCalled();
      expect(subscription.url).toContain('/calendar/tok.ics');
    });

    it('offers a webcal address for one-click subscribing', async () => {
      const subscription = await service.getSubscription('user-1');

      expect(subscription.webcalUrl).toBe(subscription.url.replace('https://', 'webcal://'));
    });

    it('replaces the token on rotate, which is what revocation means here', async () => {
      const before = (await service.getSubscription('user-1')).url;
      const after = (await service.rotateToken('user-1')).url;

      expect(after).not.toBe(before);
      expect(users.update).toHaveBeenCalledWith(
        { id: 'user-1' },
        expect.objectContaining({ calendarFeedToken: expect.stringMatching(/^[0-9a-f]{64}$/) }),
      );
    });
  });

  describe('serving the feed', () => {
    it('refuses an unknown token', async () => {
      users.findOne.mockResolvedValue(null);

      // Same response as a revoked one: a different answer would confirm the URL was once
      // real, which is worth something to anyone guessing.
      await expect(service.buildFeed('nope')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('accepts the token with or without the .ics suffix', async () => {
      await service.buildFeed('tok.ics');

      expect(users.findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { calendarFeedToken: 'tok' } }));
    });

    it('emits a parseable calendar', async () => {
      const feed = await service.buildFeed('tok');

      expect(feed.startsWith('BEGIN:VCALENDAR')).toBe(true);
      expect(feed.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
      expect(feed).toContain('BEGIN:VEVENT');
      // CRLF line endings are required; some clients reject bare newlines outright.
      expect(feed).toContain('\r\n');
    });

    it('keeps a stable identifier so a moved appointment updates in place', async () => {
      const feed = await service.buildFeed('tok');

      // Without this the calendar adds a second entry every time the appointment changes.
      expect(feed).toContain('UID:11111111-1111-1111-1111-111111111111@welluna');
    });

    it('carries the title, the time, where it is, and whose it is', async () => {
      const feed = await service.buildFeed('tok');

      expect(feed).toContain('Cardiology follow-up (Margaret Reed)');
      expect(feed).toContain('DTSTART:20260302T150000Z');
      expect(feed).toContain('City Hospital');
    });

    it('leaves the notes out', async () => {
      const feed = await service.buildFeed('tok');

      // Notes are where clinical detail accumulates, and knowing where to be does not
      // require them. The URL is a bearer credential, so the feed carries as little as it
      // usefully can.
      expect(feed).not.toContain('Blood sugar');
    });

    it('marks a cancelled appointment rather than dropping it', async () => {
      rows = [appointment({ status: AppointmentStatus.CANCELLED })];

      const feed = await service.buildFeed('tok');

      // Disappearing silently leaves someone still expecting to attend.
      expect(feed).toContain('STATUS:CANCELLED');
    });

    it('escapes characters that would otherwise break the document', async () => {
      rows = [appointment({ title: 'Review: bloods, notes; part 2', location: 'Ward 3, Level 1' })];

      const feed = await service.buildFeed('tok');

      expect(feed).toContain('Review: bloods\\, notes\\; part 2');
      expect(feed).toContain('Ward 3\\, Level 1');
    });

    it('skips an appointment with an unusable date instead of emitting a broken event', async () => {
      rows = [appointment({ appointmentDate: new Date('not a date') })];

      const feed = await service.buildFeed('tok');

      expect(feed).not.toContain('BEGIN:VEVENT');
      expect(feed).toContain('END:VCALENDAR');
    });
  });
});
