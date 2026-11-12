import dayjs from 'dayjs';
import timezonePlugin from 'dayjs/plugin/timezone';
import utcPlugin from 'dayjs/plugin/utc';
import { isMissed } from '../medication-schedule/dose-state';
import { MedicationDoseEntity } from './entities/medication-dose.entity';

dayjs.extend(utcPlugin);
dayjs.extend(timezonePlugin);

/**
 * The dose plus whatever the caller could join. `medication` is narrowed to the one field
 * used here rather than the full entity — writes pass a name they already hold instead of
 * re-fetching the relation just to satisfy a type.
 */
type DoseWithMedication = Omit<MedicationDoseEntity, 'medication' | 'loggedBy'> & {
  medication?: { name?: string | null; frequency?: string | null; dosage?: string | null } | null;
  loggedBy?: { id?: string | null; fullName?: string | null } | null;
};

/**
 * Render an instant in the profile owner's zone, offset and all:
 * `2026-08-24T21:00:00+05:00` rather than `2026-08-24T16:00:00.000Z`.
 *
 * The same moment either way — `new Date()` parses both identically — but the offset states
 * which wall clock the schedule was built against. The owner's zone is the one generation
 * used, so a shared profile reads the same to every caregiver rather than shifting to
 * whoever happens to be looking.
 */
function inZone(instant: Date | null, zone: string): string | null {
  return instant ? dayjs(instant).tz(zone).format() : null;
}

/**
 * The dose shape **every** read endpoint returns — per-medication, profile-wide, and the
 * upcoming tile. One shape means a client writes one renderer.
 *
 * **No `status` string.** State is a combination of `scheduledAt`, `skipped`, and `takenAt`,
 * exactly as the database stores it, and consumers derive it the way the server does (see
 * `dose-state.ts`). A status string would be a fourth representation of the same three
 * columns, and the first to drift.
 *
 * **No `scheduledDate`.** It was a UTC calendar day, which is the wrong day for any slot
 * whose local time falls outside the UTC-day window — `twice_daily`'s 21:00 slot for every
 * US user, among others. A server-side date string is the server guessing which timezone
 * the client wanted; `scheduledAt` carries the instant and the offset, and the client
 * formats it.
 *
 * **No `taken`.** The column is write-only and never a source of truth (§2.3). Taken-ness
 * is `takenAt !== null`.
 *
 * `isMissed` is computed per request rather than stored — it changes purely with the clock,
 * so a stored value would be wrong the moment nobody wrote to it.
 */
export function mapDoseEntity(dose: DoseWithMedication, zone: string, now: Date = new Date()) {
  return {
    id: dose.id,
    medicationId: dose.medicationId,
    medicationName: dose.medication?.name ?? null,
    /** The medication's frequency and dosage text, passed through verbatim for display. */
    medicationFrequency: dose.medication?.frequency ?? null,
    medicationDosage: dose.medication?.dosage ?? null,
    profileId: dose.profileId,

    /** Null marks an ad-hoc dose — an extra dose, an `As needed` dose, or a legacy row. */
    scheduledAt: inZone(dose.scheduledAt, zone),

    takenAt: inZone(dose.takenAt, zone),
    skipped: dose.skipped,
    skipReason: dose.skipReason,
    isMissed: isMissed({ scheduledAt: dose.scheduledAt, skipped: dose.skipped, takenAt: dose.takenAt }, now),
    notes: dose.notes,

    /**
     * Who last wrote this entry, and when they wrote it.
     *
     * A shared care profile has several people marking doses, and a log that does not say
     * which of them did it cannot answer the question anybody actually asks of it —
     * "has Mum had her warfarin, or did someone else already give it to her?". `logged_by`
     * was recorded on every write from the beginning and then returned by nothing.
     *
     * `recordedAt` is the row's `updated_at`, so an entry corrected later carries the time
     * of the correction rather than of the original. That is deliberate: the log is a record
     * of what is believed now, and `takenAt` already holds when the dose was actually taken.
     */
    loggedBy: dose.loggedBy?.id ? { id: dose.loggedBy.id, fullName: dose.loggedBy.fullName ?? null } : null,
    recordedAt: dose.takenAt || dose.skipped ? inZone(dose.updatedAt ?? null, zone) : null,
  };
}
