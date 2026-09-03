import { MedicationEntity } from '../medications/entities/medication.entity';
import { MedicationScheduleService } from './medication-schedule.service';

/**
 * The generation logic is worth testing without a database: every interesting case is
 * calendar arithmetic, and a real Postgres would only slow down the feedback on it.
 *
 * The repositories are mocked at the query-builder level, and `insert().values()` captures
 * what would have been written — that array is the unit under test.
 */

type CapturedInsert = Array<{ scheduledAt: Date }>;

function buildService(options: { timezone?: string | null } = {}) {
  const captured: CapturedInsert[] = [];

  const insertBuilder = {
    insert: () => insertBuilder,
    into: () => insertBuilder,
    values: (values: CapturedInsert) => {
      captured.push(values);
      return insertBuilder;
    },
    orIgnore: () => insertBuilder,
    execute: async () => ({ identifiers: captured[captured.length - 1]?.map(() => ({ id: 'x' })) ?? [] }),
  };

  const timezoneBuilder = {
    innerJoin: () => timezoneBuilder,
    select: () => timezoneBuilder,
    where: () => timezoneBuilder,
    getRawOne: async () => ({ timezone: options.timezone ?? null }),
  };

  const medicationRepository = { createQueryBuilder: () => timezoneBuilder } as never;
  const doseRepository = { createQueryBuilder: () => insertBuilder } as never;

  return {
    service: new MedicationScheduleService(medicationRepository, doseRepository),
    slotsOf: () => (captured[0] ?? []).map((row) => row.scheduledAt),
  };
}

function medicationWith(frequency: string, startAt: string, endAt: string): MedicationEntity {
  return {
    id: 'medication-1',
    profileId: 'profile-1',
    frequency,
    isActive: true,
    startAt: new Date(startAt),
    endAt: new Date(endAt),
  } as MedicationEntity;
}

/** Wall-clock time in a given zone, which is what a caregiver actually sees. */
function localTimes(slots: Date[], zone: string) {
  return slots.map((slot) =>
    new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', hour12: false }).format(slot),
  );
}

function localDates(slots: Date[], zone: string) {
  return slots.map((slot) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(slot),
  );
}

describe('MedicationScheduleService', () => {
  describe('slot generation', () => {
    it('emits every slot of a multi-dose frequency across the window', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Twice daily', '2026-09-01T00:00:00Z', '2026-09-03T23:59:59Z');

      await service.generateSchedule(medication);

      expect(slotsOf()).toHaveLength(6);
      expect(localTimes(slotsOf(), 'UTC')).toEqual(['09:00', '21:00', '09:00', '21:00', '09:00', '21:00']);
    });

    it('holds the weekday across a weekly schedule', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      // 2026-09-07 is a Monday.
      const medication = medicationWith('Weekly', '2026-09-07T00:00:00Z', '2026-10-05T23:59:59Z');

      await service.generateSchedule(medication);

      const weekdays = slotsOf().map((slot) => slot.getUTCDay());
      expect(new Set(weekdays)).toEqual(new Set([1]));
      expect(localDates(slotsOf(), 'UTC')).toEqual(['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28', '2026-10-05']);
    });

    it('holds the day-of-month across a monthly schedule, and does not drift', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Monthly', '2026-01-20T00:00:00Z', '2026-06-20T23:59:59Z');

      await service.generateSchedule(medication);

      expect(localDates(slotsOf(), 'UTC')).toEqual([
        '2026-01-20',
        '2026-02-20',
        '2026-03-20',
        '2026-04-20',
        '2026-05-20',
        '2026-06-20',
      ]);
    });

    it('does not skip February when a monthly schedule starts on the 31st', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Monthly', '2026-01-31T00:00:00Z', '2026-04-30T23:59:59Z');

      await service.generateSchedule(medication);

      // dayjs clamps to the last valid day rather than rolling into the next month.
      expect(localDates(slotsOf(), 'UTC')).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30']);
    });

    it('generates nothing for an unschedulable frequency', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('As needed', '2026-09-01T00:00:00Z', '2026-09-30T23:59:59Z');

      await expect(service.generateSchedule(medication)).resolves.toBe(0);
      expect(slotsOf()).toEqual([]);
    });

    it('generates nothing for unrecognised frequency text rather than erroring', async () => {
      const { service } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('take when the knee hurts', '2026-09-01T00:00:00Z', '2026-09-30T23:59:59Z');

      await expect(service.generateSchedule(medication)).resolves.toBe(0);
    });

    it('generates nothing when either end of the window is unset', async () => {
      const { service } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Once daily', '2026-09-01T00:00:00Z', '2026-09-30T23:59:59Z');
      medication.endAt = null;

      await expect(service.generateSchedule(medication)).resolves.toBe(0);
    });

    it('generates nothing for an inactive medication', async () => {
      const { service } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Once daily', '2026-09-01T00:00:00Z', '2026-09-30T23:59:59Z');
      medication.isActive = false;

      await expect(service.generateSchedule(medication)).resolves.toBe(0);
    });
  });

  describe('timezone handling', () => {
    it('places slots at the owner local wall-clock time, not UTC', async () => {
      const { service, slotsOf } = buildService({ timezone: 'Asia/Karachi' });
      const medication = medicationWith('Once daily', '2026-09-01T00:00:00+05:00', '2026-09-03T23:59:59+05:00');

      await service.generateSchedule(medication);

      expect(localTimes(slotsOf(), 'Asia/Karachi')).toEqual(['09:00', '09:00', '09:00']);
      // 09:00 in UTC+5 is 04:00 UTC — the stored instant differs from the wall clock.
      expect(slotsOf()[0].toISOString()).toBe('2026-09-01T04:00:00.000Z');
    });

    it('keeps wall-clock time across a DST transition, shifting the stored instant', async () => {
      const { service, slotsOf } = buildService({ timezone: 'America/New_York' });
      // US DST ends 2026-11-01.
      const medication = medicationWith('Once daily', '2026-10-30T00:00:00-04:00', '2026-11-03T23:59:59-05:00');

      await service.generateSchedule(medication);

      expect(localTimes(slotsOf(), 'America/New_York')).toEqual(['09:00', '09:00', '09:00', '09:00', '09:00']);

      // Oct 30-31 are EDT (UTC-4), Nov 1-3 are EST (UTC-5). Same wall clock, different instant.
      const utcHours = slotsOf().map((slot) => slot.getUTCHours());
      expect(utcHours).toEqual([13, 13, 14, 14, 14]);
    });

    it('falls back to UTC when the owner has no timezone set', async () => {
      const { service, slotsOf } = buildService({ timezone: null });
      const medication = medicationWith('Once daily', '2026-09-01T00:00:00Z', '2026-09-01T23:59:59Z');

      await service.generateSchedule(medication);

      expect(slotsOf()[0].toISOString()).toBe('2026-09-01T09:00:00.000Z');
    });

    it('falls back to UTC for an unrecognised stored timezone instead of failing', async () => {
      const { service, slotsOf } = buildService({ timezone: 'Mars/Olympus_Mons' });
      const medication = medicationWith('Once daily', '2026-09-01T00:00:00Z', '2026-09-01T23:59:59Z');

      await service.generateSchedule(medication);

      expect(slotsOf()[0].toISOString()).toBe('2026-09-01T09:00:00.000Z');
    });
  });

  describe('window bounds', () => {
    it('omits slots before a later `from`, without moving the cadence', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Weekly', '2026-09-07T00:00:00Z', '2026-10-05T23:59:59Z');

      await service.generateSchedule(medication, new Date('2026-09-20T00:00:00Z'));

      // Still Mondays: `from` filters, it does not re-anchor.
      expect(localDates(slotsOf(), 'UTC')).toEqual(['2026-09-21', '2026-09-28', '2026-10-05']);
    });

    it('excludes a slot that falls after `end_at` on the final day', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Twice daily', '2026-09-01T00:00:00Z', '2026-09-02T12:00:00Z');

      await service.generateSchedule(medication);

      // 09:00 and 21:00 on the 1st, then 09:00 on the 2nd — the 21:00 is past `end_at`.
      expect(localDates(slotsOf(), 'UTC')).toEqual(['2026-09-01', '2026-09-01', '2026-09-02']);
      expect(localTimes(slotsOf(), 'UTC')).toEqual(['09:00', '21:00', '09:00']);
    });

    it('generates the earlier slots of the start day when the window opens at midnight', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Four times daily', '2026-09-01T00:00:00Z', '2026-09-01T23:59:59Z');

      await service.generateSchedule(medication);

      expect(localTimes(slotsOf(), 'UTC')).toEqual(['08:00', '12:00', '16:00', '20:00']);
    });

    it('omits the day earlier slots when the window opens in the evening', async () => {
      const { service, slotsOf } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Four times daily', '2026-09-01T18:00:00Z', '2026-09-01T23:59:59Z');

      await service.generateSchedule(medication);

      expect(localTimes(slotsOf(), 'UTC')).toEqual(['20:00']);
    });

    it('returns nothing when the window inverts', async () => {
      const { service } = buildService({ timezone: 'UTC' });
      const medication = medicationWith('Once daily', '2026-09-10T00:00:00Z', '2026-09-20T00:00:00Z');

      await expect(service.generateSchedule(medication, new Date('2026-09-25T00:00:00Z'))).resolves.toBe(0);
    });
  });
});
