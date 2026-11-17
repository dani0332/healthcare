import { describeRecurrence, expandRecurrence, InvalidRecurrenceError, MAX_OCCURRENCES } from './recurrence';

const iso = (date: Date) => date.toISOString();
const at = (value: string) => new Date(value);

describe('expandRecurrence', () => {
  it('includes the first appointment as occurrence one', () => {
    const dates = expandRecurrence(at('2026-11-02T14:30:00Z'), { frequency: 'weekly', interval: 1, count: 3 });

    expect(dates.map(iso)).toEqual([
      '2026-11-02T14:30:00.000Z',
      '2026-11-09T14:30:00.000Z',
      '2026-11-16T14:30:00.000Z',
    ]);
  });

  it('honours an interval greater than one', () => {
    const dates = expandRecurrence(at('2026-11-02T09:00:00Z'), { frequency: 'weekly', interval: 2, count: 3 });

    expect(dates.map(iso)).toEqual([
      '2026-11-02T09:00:00.000Z',
      '2026-11-16T09:00:00.000Z',
      '2026-11-30T09:00:00.000Z',
    ]);
  });

  it('keeps a monthly series inside the right month when the day does not exist', () => {
    // 31 January repeated monthly has no 31 February. setMonth would roll it into March and
    // then keep drifting; clamping puts it on the last day of the short month instead.
    const dates = expandRecurrence(at('2026-01-31T10:00:00Z'), { frequency: 'monthly', interval: 1, count: 4 });

    expect(dates.map((date) => iso(date).slice(0, 10))).toEqual([
      '2026-01-31',
      '2026-02-28',
      '2026-03-31',
      '2026-04-30',
    ]);
  });

  it('counts each month from the original date rather than from the clamped one', () => {
    // The March occurrence is the 31st, not the 28th: clamping must not become permanent.
    const dates = expandRecurrence(at('2024-01-31T10:00:00Z'), { frequency: 'monthly', interval: 1, count: 3 });

    expect(iso(dates[2]).slice(0, 10)).toBe('2024-03-31');
  });

  it('keeps the time of day across a daylight-saving boundary', () => {
    // Advancing by whole days against the UTC instant means later occurrences do not drift
    // by an hour when the subscriber's local clock changes.
    const dates = expandRecurrence(at('2026-10-25T08:00:00Z'), { frequency: 'weekly', interval: 1, count: 2 });

    expect(iso(dates[1])).toBe('2026-11-01T08:00:00.000Z');
  });

  it('stops at an end date and includes an occurrence landing on it', () => {
    const dates = expandRecurrence(at('2026-11-02T09:00:00Z'), {
      frequency: 'weekly',
      interval: 1,
      until: at('2026-11-16T09:00:00Z'),
    });

    expect(dates).toHaveLength(3);
  });

  it('refuses a rule with neither an end date nor a count', () => {
    expect(() => expandRecurrence(at('2026-11-02T09:00:00Z'), { frequency: 'weekly', interval: 1 })).toThrow(
      InvalidRecurrenceError,
    );
  });

  it('refuses a rule with both, rather than guessing which was meant', () => {
    expect(() =>
      expandRecurrence(at('2026-11-02T09:00:00Z'), {
        frequency: 'weekly',
        interval: 1,
        count: 5,
        until: at('2026-12-01T09:00:00Z'),
      }),
    ).toThrow(InvalidRecurrenceError);
  });

  it('refuses more occurrences than the ceiling allows', () => {
    expect(() =>
      expandRecurrence(at('2026-11-02T09:00:00Z'), { frequency: 'daily', interval: 1, count: MAX_OCCURRENCES + 1 }),
    ).toThrow(/at most/);
  });

  it('caps an end date that would otherwise run past the ceiling', () => {
    const dates = expandRecurrence(at('2026-01-01T09:00:00Z'), {
      frequency: 'daily',
      interval: 1,
      until: at('2030-01-01T09:00:00Z'),
    });

    expect(dates).toHaveLength(MAX_OCCURRENCES);
  });

  it('refuses an end date that leaves a single appointment', () => {
    // Otherwise this silently creates a "series" of one, which is just an appointment.
    expect(() =>
      expandRecurrence(at('2026-11-02T09:00:00Z'), {
        frequency: 'weekly',
        interval: 1,
        until: at('2026-11-04T09:00:00Z'),
      }),
    ).toThrow(/only one appointment/);
  });

  it('refuses an end date before the first appointment', () => {
    expect(() =>
      expandRecurrence(at('2026-11-02T09:00:00Z'), {
        frequency: 'weekly',
        interval: 1,
        until: at('2026-10-01T09:00:00Z'),
      }),
    ).toThrow(/cannot end before/);
  });

  it('refuses an interval outside a sensible range', () => {
    expect(() => expandRecurrence(at('2026-11-02T09:00:00Z'), { frequency: 'weekly', interval: 0, count: 3 })).toThrow(
      InvalidRecurrenceError,
    );
    expect(() => expandRecurrence(at('2026-11-02T09:00:00Z'), { frequency: 'weekly', interval: 53, count: 3 })).toThrow(
      InvalidRecurrenceError,
    );
  });
});

describe('describeRecurrence', () => {
  it('reads naturally for a single interval', () => {
    expect(describeRecurrence({ frequency: 'weekly', interval: 1, count: 4 })).toBe('Every week, 4 times');
  });

  it('pluralises a longer interval', () => {
    expect(describeRecurrence({ frequency: 'monthly', interval: 3, count: 4 })).toBe('Every 3 months, 4 times');
  });

  it('names the end date where there is one', () => {
    expect(
      describeRecurrence({ frequency: 'daily', interval: 1, until: new Date('2026-12-01T00:00:00Z') }),
    ).toBe('Every day until 2026-12-01');
  });
});
