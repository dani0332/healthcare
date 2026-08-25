import { BadRequestException } from '@nestjs/common';
import { resolveScheduleWindow } from './schedule-window';

const NO_WINDOW = { startAt: null, endAt: null };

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
    );

    expect(window.startAt).toBeInstanceOf(Date);
    expect(window.endAt).toBeInstanceOf(Date);
  });

  it('treats no dates as a medication without a schedule, not an error', () => {
    expect(resolveScheduleWindow({}, NO_WINDOW, 'Once daily')).toEqual(NO_WINDOW);
  });

  it('rejects one end without the other', () => {
    expect(() => resolveScheduleWindow({ startAt: todayAt('00:00:00') }, NO_WINDOW, 'Once daily')).toThrow(
      BadRequestException,
    );
    expect(() => resolveScheduleWindow({ endAt: daysFromToday(10) }, NO_WINDOW, 'Once daily')).toThrow(BadRequestException);
  });

  it('completes a half-open window from stored state on update', () => {
    const stored = { startAt: new Date(todayAt('00:00:00')), endAt: new Date(daysFromToday(10)) };
    const window = resolveScheduleWindow({ endAt: daysFromToday(20) }, stored, 'Once daily');

    expect(window.startAt).toEqual(stored.startAt);
    expect(window.endAt).toEqual(new Date(daysFromToday(20)));
  });

  it('rejects a start before the caller local today', () => {
    expect(() => resolveScheduleWindow({ startAt: daysFromToday(-1), endAt: daysFromToday(10) }, NO_WINDOW, 'Once daily')).toThrow(
      /cannot start before today/,
    );
  });

  it('accepts a start earlier today, so this morning slots can be backfilled', () => {
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(10) }, NO_WINDOW, 'Four times daily'),
    ).not.toThrow();
  });

  it('rejects a timestamp carrying no offset, rather than assuming UTC', () => {
    expect(() => resolveScheduleWindow({ startAt: '2099-01-01T00:00:00', endAt: '2099-01-10T00:00:00' }, NO_WINDOW, 'Once daily')).toThrow(
      /timezone offset/,
    );
  });

  it('rejects an end at or before the start', () => {
    const start = todayAt('10:00:00');
    expect(() => resolveScheduleWindow({ startAt: start, endAt: start }, NO_WINDOW, 'Once daily')).toThrow(
      /must be after its start/,
    );
  });

  it('enforces the frequency cap on how far the end may sit', () => {
    // Four times daily caps at 30 days.
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(45) }, NO_WINDOW, 'Four times daily'),
    ).toThrow(/at most 30 days/);

    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(45) }, NO_WINDOW, 'Once daily'),
    ).not.toThrow();
  });

  it('refuses a schedule on an as-needed medication', () => {
    expect(() =>
      resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(10) }, NO_WINDOW, 'As needed'),
    ).toThrow(/cannot have a schedule/);
  });

  it('refuses a schedule when the frequency is unrecognised or unset', () => {
    expect(() => resolveScheduleWindow({ startAt: todayAt('00:00:00'), endAt: daysFromToday(10) }, NO_WINDOW, null)).toThrow(
      /Choose a frequency/,
    );
  });
});
