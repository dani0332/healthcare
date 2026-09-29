import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import dayjs from 'dayjs';
import timezonePlugin from 'dayjs/plugin/timezone';
import utcPlugin from 'dayjs/plugin/utc';
import { Repository } from 'typeorm';
import { MedicationDoseEntity } from '../medications/entities/medication-dose.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { UserEntity } from '../users/entities/user.entity';
import { MedicationFrequency, resolveFrequency } from './medication-frequency.catalog';

// Both plugins, once, at module load. `timezone` depends on `utc`, and without them
// `dayjs.tz()` does not throw — it silently returns the wrong instant.
dayjs.extend(utcPlugin);
dayjs.extend(timezonePlugin);

const DEFAULT_TIMEZONE = 'UTC';

/**
 * Hard ceiling on rows one generation call may produce. `maxScheduleDays` already keeps a
 * legitimate schedule near 150 doses; this exists so a bad `end_at` that slipped past DTO
 * validation cannot walk the calendar indefinitely.
 */
const MAX_GENERATED_DOSES = 500;

/**
 * Generates and maintains scheduled dose rows.
 *
 * ## Callers must authorize first — this service does not
 *
 * **No method here performs a permission check.** Every caller is expected to have already
 * run `requireAccessibleMedication` / `requireWritableMedication` and to pass in an entity
 * it has confirmed the user may touch.
 *
 * `regenerateForUser(userId)` is the trap: its `userId` scopes *which rows to rebuild*, and
 * looks exactly like an ownership check without being one. Passing an unverified id
 * rebuilds that user's schedule for them; it does not grant or deny anything.
 *
 * ## This module is a leaf, deliberately
 *
 * It imports only `TypeOrmModule.forFeature([...])` — no feature module, ever. Wiring
 * `UsersModule → MedicationsModule` would close a real cycle
 * (`UsersModule → MedicationsModule → ProfilesModule → UsersModule`), and timezone changes
 * are written in `UsersModule` while generation lives here. The moment this service needs
 * `ProfilesService`, the cycle returns — so the owner's timezone is reached by query join
 * (`medication → care_profile → owner`), never through another service.
 *
 * It also does no audit logging and serves no HTTP reads; both need the caller's context.
 */
@Injectable()
export class MedicationScheduleService {
  private readonly logger = new Logger(MedicationScheduleService.name);

  constructor(
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(MedicationDoseEntity)
    private readonly medicationDoseRepository: Repository<MedicationDoseEntity>,
  ) {}

  /**
   * Insert the medication's slots. Idempotent: every insert is `orIgnore()` against the
   * unique index on `(medication_id, scheduled_at)`, so calling twice writes nothing the
   * second time. Safe to call on a medication that already has a schedule.
   *
   * `from` narrows the lower bound only. The cadence is always anchored to `start_at`, so
   * a later `from` cannot shift which weekday or day-of-month the schedule lands on.
   */
  async generateSchedule(medication: MedicationEntity, from?: Date): Promise<number> {
    const slots = await this.resolveSlots(medication, from);
    return this.insertSlots(medication, slots);
  }

  /**
   * Append slots out to a newly extended `end_at`. Identical to `generateSchedule` with a
   * `from` of now, and kept separate on purpose: this one is append-only, where
   * `regenerateSchedule` churns row ids. The call sites should read differently because
   * they behave differently.
   */
  async extendSchedule(medication: MedicationEntity, until: Date): Promise<number> {
    const slots = await this.resolveSlots(medication, new Date(), until);
    return this.insertSlots(medication, slots);
  }

  /**
   * Destructive rebuild, for when the slot *times* move — a frequency edit, or a timezone
   * change. Clears future untouched rows, then regenerates.
   *
   * Taken, skipped, and past doses are never removed, so history survives a caregiver
   * changing their mind about a schedule.
   */
  async regenerateSchedule(medication: MedicationEntity): Promise<number> {
    await this.clearFutureSchedule(medication.id, 'regenerate');
    return this.generateSchedule(medication, new Date());
  }

  /**
   * Remove future slots nothing has happened to yet. Used on deactivate, delete, and when
   * an end date is shortened.
   *
   * The `WHERE` is the safety invariant: `taken_at IS NULL AND skipped = false AND
   * scheduled_at > now()`. Taken and skipped rows are history; past rows are the record of
   * what was missed. Ad-hoc rows are excluded for free — a null `scheduled_at` never
   * satisfies `> now()`.
   */
  async clearFutureSchedule(medicationId: string, reason: string): Promise<number> {
    const result = await this.medicationDoseRepository
      .createQueryBuilder()
      .delete()
      .from(MedicationDoseEntity)
      .where('medication_id = :medicationId', { medicationId })
      .andWhere('scheduled_at > now()')
      .andWhere('taken_at IS NULL')
      .andWhere('skipped = false')
      .execute();

    const removed = result.affected ?? 0;
    if (removed > 0) {
      this.logger.log(`Cleared ${removed} future dose(s) for medication ${medicationId} (${reason}).`);
    }

    return removed;
  }

  /**
   * Rebuild every schedule belonging to this user after their timezone changes — **the
   * entire reason this module exists as a leaf.**
   *
   * Only medications whose slot times actually moved are touched, so a user in a zone with
   * the same offset pays nothing. `userId` scopes the rebuild; it is not a permission check.
   */
  async regenerateForUser(userId: string): Promise<number> {
    const medications = await this.medicationRepository
      .createQueryBuilder('medication')
      .innerJoin('medication.profile', 'profile')
      .where('profile.ownerId = :userId', { userId })
      .andWhere('medication.isActive = true')
      .andWhere('medication.startAt IS NOT NULL')
      .andWhere('medication.endAt IS NOT NULL')
      .andWhere('medication.endAt > now()')
      .andWhere('medication.deletedAt IS NULL')
      .getMany();

    let written = 0;
    for (const medication of medications) {
      const zone = await this.resolveOwnerTimezone(medication);
      if (!(await this.hasTimezoneDrift(medication, zone))) {
        continue;
      }

      written += await this.regenerateSchedule(medication);
    }

    if (written > 0) {
      this.logger.log(`Regenerated ${written} dose(s) across ${medications.length} medication(s) for user ${userId}.`);
    }

    return written;
  }

  /**
   * The owner's zone for a profile, by id.
   *
   * Same join as {@link resolveOwnerTimezone}, entered one level down — the read paths often
   * hold a profile rather than a medication. Kept here rather than duplicated in
   * `MedicationsService` so generation and display can never resolve different zones for the
   * same profile, which would write a slot under one day and read it back under another.
   */
  async resolveProfileTimezone(profileId: string): Promise<string> {
    const row = await this.medicationRepository.manager
      .createQueryBuilder()
      .select('owner.timezone', 'timezone')
      .from(CareProfileEntity, 'profile')
      .innerJoin('profile.owner', 'owner')
      .where('profile.id = :profileId', { profileId })
      .getRawOne<{ timezone: string | null }>();

    return this.normalizeTimezone(row?.timezone, `profile ${profileId}`);
  }

  /** A user's own zone, for reads not scoped to a single profile. */
  async resolveUserTimezone(userId: string): Promise<string> {
    const row = await this.medicationRepository.manager
      .createQueryBuilder()
      .select('owner.timezone', 'timezone')
      .from(UserEntity, 'owner')
      .where('owner.id = :userId', { userId })
      .getRawOne<{ timezone: string | null }>();

    return this.normalizeTimezone(row?.timezone, `user ${userId}`);
  }

  /** Future slots still awaiting action. Served by the `(medication_id, scheduled_at)` index. */
  async countFutureScheduled(medicationId: string): Promise<number> {
    return this.medicationDoseRepository
      .createQueryBuilder('dose')
      .where('dose.medicationId = :medicationId', { medicationId })
      .andWhere('dose.scheduledAt > now()')
      .andWhere('dose.takenAt IS NULL')
      .andWhere('dose.skipped = false')
      .getCount();
  }

  /**
   * The owner's IANA zone, reached by join rather than through `ProfilesService` — see the
   * class comment on why that matters. A shared profile generates in the *owner's* zone, so
   * one medication has one schedule regardless of which caregiver is looking at it.
   *
   * Public because the read paths need the *same* zone to place day boundaries on. If they
   * resolved it separately the two would eventually disagree, and a 21:00 slot would be
   * written under one day and read back under another. Still no authorization: callers must
   * already hold a medication they are allowed to see.
   */
  async resolveOwnerTimezone(medication: MedicationEntity): Promise<string> {
    const row = await this.medicationRepository
      .createQueryBuilder('medication')
      .innerJoin('medication.profile', 'profile')
      .innerJoin('profile.owner', 'owner')
      .select('owner.timezone', 'timezone')
      .where('medication.id = :id', { id: medication.id })
      .getRawOne<{ timezone: string | null }>();

    return this.normalizeTimezone(row?.timezone, `medication ${medication.id}`);
  }

  /**
   * Would regenerating actually move anything? Compares the earliest future slot's local
   * wall-clock time against what the catalog says it should be in the given zone.
   *
   * A medication with no future slots reports drift, so it gets rebuilt rather than left
   * empty.
   */
  private async hasTimezoneDrift(medication: MedicationEntity, zone: string): Promise<boolean> {
    const frequency = resolveFrequency(medication.frequency);
    if (!frequency?.schedulable) {
      return false;
    }

    const next = await this.medicationDoseRepository
      .createQueryBuilder('dose')
      .where('dose.medicationId = :medicationId', { medicationId: medication.id })
      .andWhere('dose.scheduledAt > now()')
      .andWhere('dose.takenAt IS NULL')
      .andWhere('dose.skipped = false')
      .orderBy('dose.scheduledAt', 'ASC')
      .getOne();

    if (!next?.scheduledAt) {
      return true;
    }

    return !frequency.times.includes(dayjs(next.scheduledAt).tz(zone).format('HH:mm'));
  }

  /**
   * The `dayjs` walk. Steps by **calendar** units — `add(1, 'month')` from the 20th lands
   * on the 20th every month, where adding 30 days drifts to the 19th, then the 18th.
   * Weekly likewise holds its weekday. This is why the catalog carries `intervalUnit`
   * rather than a day count.
   *
   * The cadence is anchored to `start_at`; `from` and `until` only bound which of those
   * slots are emitted. Anchoring to `from` instead would let a mid-schedule regeneration
   * silently move "every Monday" to whatever day it ran.
   */
  private buildSlots(
    frequency: MedicationFrequency,
    anchor: Date,
    from: Date,
    until: Date,
    zone: string,
  ): Date[] {
    if (!frequency.schedulable || frequency.intervalUnit === null || frequency.intervalCount === null) {
      return [];
    }

    const slots: Date[] = [];
    const untilMs = until.getTime();
    const fromMs = from.getTime();

    // Step the *calendar date* in UTC, then resolve each wall-clock slot back into the
    // owner's zone. Both halves matter across a DST boundary:
    //
    // - Stepping in UTC keeps `add(1, 'day')` an exact calendar day. Stepping a zoned value
    //   adds 24 absolute hours, which on a 25-hour day lands back on the previous date.
    // - Re-parsing with `dayjs.tz(...)` re-resolves the offset for that specific date.
    //   Calling `.hour()` on a value produced by `.tz()` reuses the offset captured at
    //   construction, so a 09:00 slot silently becomes 08:00 once the clocks change.
    const anchorDate = dayjs(anchor).tz(zone).format('YYYY-MM-DD');
    const anchorDay = dayjs.utc(anchorDate);

    for (let step = 0; slots.length <= MAX_GENERATED_DOSES; step += 1) {
      const dayKey = anchorDay.add(step * frequency.intervalCount, frequency.intervalUnit).format('YYYY-MM-DD');

      // Every slot on this day is at or after its start, so once the day itself is past
      // `until` no later step can produce anything in range.
      if (dayjs.tz(`${dayKey}T00:00:00`, zone).valueOf() > untilMs) {
        break;
      }

      for (const time of frequency.times) {
        const slot = dayjs.tz(`${dayKey}T${time}:00`, zone);
        const slotMs = slot.valueOf();

        if (slotMs >= fromMs && slotMs <= untilMs) {
          slots.push(slot.toDate());
        }
      }
    }

    if (slots.length > MAX_GENERATED_DOSES) {
      this.logger.warn(
        `Slot generation hit the ${MAX_GENERATED_DOSES}-dose ceiling; truncating. Check the medication's end_at.`,
      );
      return slots.slice(0, MAX_GENERATED_DOSES);
    }

    return slots;
  }

  /** Everything `generateSchedule` and `extendSchedule` share: the guards, then the walk. */
  private async resolveSlots(medication: MedicationEntity, from?: Date, until?: Date): Promise<Date[]> {
    // Both ends or nothing. A medication with an unschedulable frequency, or with dates
    // unset — which is every imported and every legacy row — generates nothing.
    if (!medication.startAt || !medication.endAt || !medication.isActive) {
      return [];
    }

    const frequency = resolveFrequency(medication.frequency);
    if (!frequency?.schedulable) {
      return [];
    }

    const zone = await this.resolveOwnerTimezone(medication);
    const lowerBound = from && from.getTime() > medication.startAt.getTime() ? from : medication.startAt;
    const upperBound = until && until.getTime() < medication.endAt.getTime() ? until : medication.endAt;

    if (lowerBound.getTime() > upperBound.getTime()) {
      return [];
    }

    return this.buildSlots(frequency, medication.startAt, lowerBound, upperBound, zone);
  }

  /**
   * One statement, not one per row. `orIgnore()` against the unique index is what makes
   * every generation path idempotent at the database level rather than in application
   * logic — no read-then-write, and no race between two callers.
   */
  private async insertSlots(medication: MedicationEntity, slots: Date[]): Promise<number> {
    if (slots.length === 0) {
      return 0;
    }

    const result = await this.medicationDoseRepository
      .createQueryBuilder()
      .insert()
      .into(MedicationDoseEntity)
      .values(
        slots.map((scheduledAt) => ({
          medicationId: medication.id,
          profileId: medication.profileId,
          scheduledAt,
          taken: false,
          skipped: false,
        })),
      )
      .orIgnore()
      .execute();

    return result.identifiers.filter(Boolean).length;
  }

  /**
   * An unset or unrecognised zone falls back to UTC rather than throwing. A stored zone can
   * become invalid — the IANA database renames zones — and refusing to generate would be a
   * worse failure than generating against UTC.
   *
   * Validated with a `try`/`catch` rather than `Intl.supportedValuesOf('timeZone')`, which
   * rejects legitimate aliases like `Asia/Calcutta`.
   */
  private normalizeTimezone(zone: string | null | undefined, subject: string): string {
    const trimmed = zone?.trim();

    // A null zone is legitimate and must not block generation — but it is silent, and the
    // result is a schedule sitting at the wrong wall-clock time for everyone outside UTC.
    // Say so loudly enough to notice in a terminal.
    if (!trimmed) {
      this.logger.warn(
        `${subject}: owner has no timezone set — using ${DEFAULT_TIMEZONE}. ` +
          `Slot times will be wrong for any owner not actually in ${DEFAULT_TIMEZONE}. Set users.timezone via PATCH /users/me.`,
      );
      return DEFAULT_TIMEZONE;
    }

    try {
      Intl.DateTimeFormat(undefined, { timeZone: trimmed });
      return trimmed;
    } catch {
      this.logger.warn(`${subject}: unknown timezone "${trimmed}"; falling back to ${DEFAULT_TIMEZONE}.`);
      return DEFAULT_TIMEZONE;
    }
  }
}
