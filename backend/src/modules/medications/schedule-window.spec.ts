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
});
