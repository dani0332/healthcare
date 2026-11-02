import { BadRequestException } from '@nestjs/common';
import { resolveScheduleWindow } from './schedule-window';

const NO_WINDOW = { startAt: null, endAt: null };
const ZONE = 'UTC';

/** An offset-bearing timestamp for today, so "not in the past" tests do not rot. */
function todayAt(time: string, offset = '+00:00') {
  const [sign, hh, mm] = [offset[0], Number(offset.slice(1, 3)), Number(offset.slice(4, 6))];
  const shift = (sign === '-' ? -1 : 1) * (hh * 60 + mm);
  const local = new Date(Date.now() + shift * 60_000);
  return `${local.toISOString().slice(0, 10)}T${time}${offset}`;
}

function daysFromToday(days: number, offset = '+00:00') {
  const local = new Date(Date.now() + days * 86_400_000);
  return `${local.toISOString().slice(0, 10)}T12:00:00${offset}`;
}

describe('resolveScheduleWindow', () => {
  it('accepts a valid window', () => {
    const window = resolveScheduleWindow(
      { startAt: todayAt('00:00:00'), endAt: daysFromToday(20) },
      NO_WINDOW,
      'Once daily',
      ZONE,
    );

    expect(window.startAt).toBeInstanceOf(Date);
    expect(window.endAt).toBeInstanceOf(Date);
  });

  it('treats no dates as a medication without a schedule, not an error', () => {
    expect(resolveScheduleWindow({}, NO_WINDOW, 'Once daily', ZONE)).toEqual(NO_WINDOW);
  });

  it('rejects one end without the other', () => {
    expect(() => resolveScheduleWindow({ startAt: todayAt('00:00:00') }, NO_WINDOW, 'Once daily', ZONE)).toThrow(
      BadRequestException,
    );
    expect(() => resolveScheduleWindow({ endAt: daysFromToday(10) }, NO_WINDOW, 'Once daily', ZONE)).toThrow(BadRequestException);
  });

  it('completes a half-open window from stored state on update', () => {
    const stored = { startAt: new Date(todayAt('00:00:00')), endAt: new Date(daysFromToday(10)) };
    const window = resolveScheduleWindow({ endAt: daysFromToday(20) }, stored, 'Once daily', ZONE);

    expect(window.startAt).toEqual(stored.startAt);
    expect(window.endAt).toEqual(new Date(daysFromToday(20)));
  });

  it('rejects a start before the caller local today', () => {
    expect(() =>
      resolveScheduleWindow({ startAt: daysFromToday(-1), endAt: daysFromToday(10) }, NO_WINDOW, 'Once daily', ZONE),
    ).toThrow(/cannot start before today/);
  });

  it('accepts a start earlier today, so this morning slots can be backfilled', () => {
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(10) }, NO_WINDOW, 'Four times daily', ZONE),
    ).not.toThrow();
  });

  it('resolves a timestamp carrying no offset against the given zone, instead of assuming UTC', () => {
    const window = resolveScheduleWindow(
      { startAt: todayAt('00:00:00').slice(0, -6), endAt: daysFromToday(10).slice(0, -6) },
      NO_WINDOW,
      'Once daily',
      ZONE,
    );

    expect(window.startAt).toEqual(new Date(todayAt('00:00:00')));
    expect(window.endAt).toEqual(new Date(daysFromToday(10)));
  });

  it('rejects an end at or before the start', () => {
    const start = todayAt('10:00:00');
    expect(() => resolveScheduleWindow({ startAt: start, endAt: start }, NO_WINDOW, 'Once daily', ZONE)).toThrow(
      /must be after its start/,
    );
  });

  it('enforces the frequency cap on how far the end may sit', () => {
    // Four times daily caps at 30 days.
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(45) }, NO_WINDOW, 'Four times daily', ZONE),
    ).toThrow(/at most 30 days/);

    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(45) }, NO_WINDOW, 'Once daily', ZONE),
    ).not.toThrow();
  });

  /**
   * A 30-day course is the unit prescriptions are written and dispensed in, and the
   * medication form offers it as a one-press duration for every frequency.
   *
   * These two tests pin the interaction that makes that work. The form sends the end date
   * at 23:59:59 so the final day's doses are included, which means a course counted
   * exclusively — start, plus thirty days — reaches the server as a span of 30.99 days and
   * is refused by the two frequencies capped at 30. The form therefore counts inclusively:
   * a 30-day course ends on day 30, not on day 31.
   */
  describe('a 30-day course', () => {
    const everySchedulableFrequency = [
      'Once daily',
      'Twice daily',
      'Three times daily',
      'Four times daily',
      'Every morning',
      'Every evening',
      'Every night',
      'Every 8 hours',
      'Every 6 hours',
      'Weekly',
      'Monthly',
    ];

    it.each(everySchedulableFrequency)('is accepted for %s', (frequency) => {
      // Day 1 through day 30 inclusive, ending at the close of the final day.
      const start = todayAt('00:00:00');
      const end = `${new Date(Date.now() + 29 * 86_400_000).toISOString().slice(0, 10)}T23:59:59+00:00`;

      expect(() => resolveScheduleWindow({ startAt: start, endAt: end }, NO_WINDOW, frequency, ZONE)).not.toThrow();
    });

    it('is refused when counted exclusively, for a frequency capped at 30 days', () => {
      // Thirty days *after* the start, ending at 23:59:59 — 30.99 days of span. This is
      // the mistake the inclusive convention exists to avoid; if this ever stops throwing,
      // the cap moved and the form's presets should be revisited.
      const start = todayAt('00:00:00');
      const end = `${new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10)}T23:59:59+00:00`;

      expect(() => resolveScheduleWindow({ startAt: start, endAt: end }, NO_WINDOW, 'Four times daily', ZONE)).toThrow(
        BadRequestException,
      );
    });
  });

  it('refuses a schedule on an as-needed medication', () => {
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(10) }, NO_WINDOW, 'As needed', ZONE),
    ).toThrow(/cannot have a schedule/);
  });

  it('refuses a schedule when the frequency is unrecognised or unset', () => {
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(10) }, NO_WINDOW, null, ZONE),
    ).toThrow(/Choose a frequency/);
  });

  describe('editing a medication that started in the past', () => {
    // The reported bug: a caregiver could not change anything about an active medication
    // without being told its start date was invalid, because an edit form resends every
    // field it loaded and the rule fired on presence rather than on change.
    const startedThreeWeeksAgo = {
      startAt: new Date(daysFromToday(-21)),
      endAt: new Date(daysFromToday(10)),
    };

    it('accepts an unchanged past start date', () => {
      expect(() =>
        resolveScheduleWindow(
          { startAt: daysFromToday(-21), endAt: daysFromToday(10) },
          startedThreeWeeksAgo,
          'Once daily',
          ZONE,
        ),
      ).not.toThrow();
    });

    it('keeps the original start date rather than moving it forward', () => {
      const window = resolveScheduleWindow(
        { startAt: daysFromToday(-21), endAt: daysFromToday(20) },
        startedThreeWeeksAgo,
        'Once daily',
        ZONE,
      );

      // Losing when the course actually began is the part that matters clinically; the
      // error message was only how it showed up.
      expect(window.startAt).toEqual(new Date(daysFromToday(-21)));
    });

    it('still refuses to move a start date further into the past', () => {
      expect(() =>
        resolveScheduleWindow(
          { startAt: daysFromToday(-30), endAt: daysFromToday(10) },
          startedThreeWeeksAgo,
          'Once daily',
          ZONE,
        ),
      ).toThrow(/cannot start before today/);
    });

    it('still refuses a past start on a schedule that did not have one', () => {
      expect(() =>
        resolveScheduleWindow({ startAt: daysFromToday(-1), endAt: daysFromToday(10) }, NO_WINDOW, 'Once daily', ZONE),
      ).toThrow(/cannot start before today/);
    });
  });
});
