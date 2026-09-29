/**
 * The single source of truth for what a medication frequency *means*.
 *
 * Served verbatim by `GET /medications/frequencies`. The frontend used to keep three
 * separate hardcoded copies of this map and they disagreed with each other; anything
 * that needs to turn "Twice daily" into actual clock times reads it from here instead.
 *
 * ## How the two interval fields divide the work
 *
 * `times` handles repeats *inside* one interval. `intervalCount` handles the gap
 * *between* intervals. They move in opposite directions, which is the part that trips
 * people up:
 *
 * ```ts
 * // Four times daily -> four slots, no gap.
 * { times: ['08:00', '12:00', '16:00', '20:00'], intervalUnit: 'day', intervalCount: 1 }
 *
 * // Every other day -> one slot, a two-day gap.  NOT intervalCount: 4 above.
 * { times: ['09:00'], intervalUnit: 'day', intervalCount: 2 }
 *
 * // Twice a day, every other day -> both at once.
 * { times: ['08:00', '20:00'], intervalUnit: 'day', intervalCount: 2 }
 * ```
 *
 * Every entry below currently has `intervalCount: 1`, because no frequency we offer
 * skips an interval. The field is not dead weight: it is what lets alternate-day and
 * every-N-weeks regimens (steroid tapers, biweekly injections, quarterly depots) be
 * added as data rather than as generator code. Examples, if you are adding one:
 *
 * ```ts
 * { key: 'every_other_day',  intervalUnit: 'day',   intervalCount: 2 }  // alternate-day taper
 * { key: 'every_2_weeks',    intervalUnit: 'week',  intervalCount: 2 }  // biweekly injection
 * { key: 'every_3_months',   intervalUnit: 'month', intervalCount: 3 }  // quarterly depot
 * ```
 *
 * ## Why `intervalUnit` is a calendar unit
 *
 * `day | week | month`, stepped with `dayjs().add(intervalCount, intervalUnit)` — never
 * a fixed day count. Adding one month from the 20th lands on the 20th every month;
 * adding 30 days drifts to the 19th, then the 18th. Weekly likewise holds its weekday.
 * An earlier draft used `intervalDays` and this is exactly what broke.
 *
 * ## Why the `maxScheduleDays` caps look inconsistent
 *
 * They are a row-volume budget, not a clinical opinion: each one keeps a single
 * schedule under roughly 150 generated dose rows. 4x/day x 30 = 120, 3x/day x 45 = 135,
 * 2x/day x 60 = 120, 1x/day x 90 = 90, weekly x 365 = 52, monthly x 730 = 24. Multiply
 * before changing one.
 *
 * ## Unschedulable entries
 *
 * `As needed` and `Other` carry `schedulable: false` with `intervalUnit` and
 * `intervalCount` set to `null` — deliberately not `'day'` / `0`, which would be a
 * division-by-zero waiting to happen. Callers must branch on `schedulable`, not on a
 * zero interval. Their doses are recorded ad-hoc, with no slot to action.
 *
 * ## Aliases
 *
 * Matched by {@link resolveFrequency}, lowercased and trimmed. They cover prescription
 * shorthand (`bid`, `qhs`, `prn`) and the non-canonical strings that already exist in
 * user data — `"Twice daily with meals"`, `"Once nightly"`,
 * `"Once daily before breakfast"`. The catalog deliberately does not *parse* qualifiers;
 * it matches whole strings, and anything it does not recognise resolves to `null`
 * rather than to a guess.
 */

export type MedicationFrequencyIntervalUnit = 'day' | 'week' | 'month';

export type MedicationFrequency = {
  /** Normalised slug. This is what the client sends and what we store. */
  key: string;
  /** Display string. */
  label: string;
  /** `HH:mm` slots within one interval, in the profile owner's timezone. */
  times: string[];
  /** Calendar unit to step by. `null` when the frequency generates nothing. */
  intervalUnit: MedicationFrequencyIntervalUnit | null;
  /** How many units between repeats. `null` when the frequency generates nothing. */
  intervalCount: number | null;
  /** Cap on how far past `start_at` that `end_at` may be set. `null` when unschedulable. */
  maxScheduleDays: number | null;
  /** Whether this frequency generates doses at all. */
  schedulable: boolean;
  /** Lowercase strings that resolve to this entry, beyond `key` and `label`. */
  aliases: string[];
};

export const MEDICATION_FREQUENCIES: readonly MedicationFrequency[] = [
  {
    key: 'once_daily',
    label: 'Once daily',
    times: ['09:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 90,
    schedulable: true,
    aliases: ['qd', 'od', 'daily', '1x daily', 'once a day', 'one time daily'],
  },
  {
    key: 'twice_daily',
    label: 'Twice daily',
    times: ['09:00', '21:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 60,
    schedulable: true,
    aliases: ['bid', 'b.i.d.', '2x daily', 'twice a day', 'twice daily with meals'],
  },
  {
    key: 'three_times_daily',
    label: 'Three times daily',
    times: ['08:00', '14:00', '20:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 45,
    schedulable: true,
    aliases: ['tid', 't.i.d.', '3x daily', 'three times a day'],
  },
  {
    key: 'four_times_daily',
    label: 'Four times daily',
    times: ['08:00', '12:00', '16:00', '20:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 30,
    schedulable: true,
    aliases: ['qid', 'q.i.d.', '4x daily', 'four times a day'],
  },
  {
    key: 'every_morning',
    label: 'Every morning',
    times: ['08:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 90,
    schedulable: true,
    aliases: ['qam', 'q.a.m.', 'in the morning', 'each morning', 'once daily before breakfast'],
  },
  {
    key: 'every_evening',
    label: 'Every evening',
    times: ['18:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 90,
    schedulable: true,
    aliases: ['qpm', 'q.p.m.', 'in the evening', 'each evening'],
  },
  {
    key: 'every_night',
    label: 'Every night',
    times: ['22:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 90,
    schedulable: true,
    aliases: ['qhs', 'q.h.s.', 'nightly', 'once nightly', 'at bedtime', 'before bed'],
  },
  {
    key: 'every_8_hours',
    label: 'Every 8 hours',
    times: ['06:00', '14:00', '22:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 45,
    schedulable: true,
    aliases: ['q8h', 'q8', 'every eight hours'],
  },
  {
    key: 'every_6_hours',
    label: 'Every 6 hours',
    times: ['00:00', '06:00', '12:00', '18:00'],
    intervalUnit: 'day',
    intervalCount: 1,
    maxScheduleDays: 30,
    schedulable: true,
    aliases: ['q6h', 'q6', 'every six hours'],
  },
  {
    key: 'weekly',
    label: 'Weekly',
    times: ['09:00'],
    intervalUnit: 'week',
    intervalCount: 1,
    maxScheduleDays: 365,
    schedulable: true,
    aliases: ['qw', 'q.w.', 'once weekly', 'once a week', 'every week'],
  },
  {
    key: 'monthly',
    label: 'Monthly',
    times: ['09:00'],
    intervalUnit: 'month',
    intervalCount: 1,
    maxScheduleDays: 730,
    schedulable: true,
    aliases: ['qm', 'q.m.', 'once monthly', 'once a month', 'every month'],
  },
  {
    key: 'as_needed',
    label: 'As needed',
    times: [],
    intervalUnit: null,
    intervalCount: null,
    maxScheduleDays: null,
    schedulable: false,
    aliases: ['prn', 'p.r.n.', 'as required', 'when needed', 'if needed'],
  },
  {
    key: 'other',
    label: 'Other',
    times: [],
    intervalUnit: null,
    intervalCount: null,
    maxScheduleDays: null,
    schedulable: false,
    aliases: ['custom', 'see instructions', 'per doctor'],
  },
];

let FREQUENCY_LOOKUP = new Map<string, MedicationFrequency>();
let ACTIVE_FREQUENCIES: readonly MedicationFrequency[] = MEDICATION_FREQUENCIES;

function buildLookup(frequencies: readonly MedicationFrequency[]) {
  const lookup = new Map<string, MedicationFrequency>();

  for (const frequency of frequencies) {
    for (const term of [frequency.key, frequency.label, ...frequency.aliases]) {
      lookup.set(term.toLowerCase().trim(), frequency);
    }
  }

  return lookup;
}

FREQUENCY_LOOKUP = buildLookup(MEDICATION_FREQUENCIES);

/**
 * Swaps in the admin-managed catalog loaded from `medication_frequencies`.
 *
 * `resolveFrequency` is called from pure scheduling code and from `schedule-window.ts`,
 * both synchronous and both heavily tested. Making them async to await a database read
 * would ripple through the whole dose generator for no benefit, so the catalog is pushed
 * in from `CatalogsService` at boot and after every admin write instead of pulled on
 * demand. An empty or failed load leaves the built-in list in place.
 */
export function setActiveFrequencyCatalog(frequencies: readonly MedicationFrequency[] | null | undefined) {
  if (!frequencies || frequencies.length === 0) {
    ACTIVE_FREQUENCIES = MEDICATION_FREQUENCIES;
    FREQUENCY_LOOKUP = buildLookup(MEDICATION_FREQUENCIES);
    return;
  }

  ACTIVE_FREQUENCIES = frequencies;
  FREQUENCY_LOOKUP = buildLookup(frequencies);
}

/** The catalog currently in force — the admin-managed list when one is loaded. */
export function getActiveFrequencies(): readonly MedicationFrequency[] {
  return ACTIVE_FREQUENCIES;
}

/**
 * Turn stored or user-supplied frequency text into a catalog entry.
 *
 * This is the **only** place frequency text is interpreted. Matches `key`, then
 * `label`, then `aliases`, all lowercased and trimmed. Unrecognised text returns
 * `null` — never a fallback guess, because guessing wrong silently schedules the
 * wrong number of doses.
 *
 * ```ts
 * resolveFrequency('BID')                      // -> twice_daily
 * resolveFrequency('  Once Nightly  ')         // -> every_night
 * resolveFrequency('take when your knee hurts') // -> null
 * ```
 */
export function resolveFrequency(raw: string | null | undefined): MedicationFrequency | null {
  if (!raw) {
    return null;
  }

  return FREQUENCY_LOOKUP.get(raw.toLowerCase().trim()) ?? null;
}
