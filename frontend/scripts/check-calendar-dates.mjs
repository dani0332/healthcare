/**
 * Guard against the date-only off-by-one.
 *
 * Nine columns in this app are a Postgres `date` and arrive as "2026-11-25": a calendar day
 * with no time and no zone. `new Date("2026-11-25")` reads that as *UTC* midnight, which is
 * the evening of the 24th anywhere west of Greenwich -- so the dashboard wrote the day before
 * the one that was entered, and a task due today fell behind local midnight and dropped out
 * of the "next 7 days" filter entirely.
 *
 * The bug is invisible at UTC and east of it, which is why it reached a customer: the whole
 * team and CI sit at or east of Greenwich. So this does not assert in one timezone -- it
 * re-runs itself across a spread of them, which is the only thing that actually catches it.
 *
 * Run with `npm run test:dates`. No test framework: the frontend has none, and this needs to
 * fork itself with a different TZ, which a per-process runner cannot do anyway.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import assert from 'node:assert';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const LIB = path.join(HERE, '..', 'src', 'lib');

/** UTC-10 through UTC+13, so both sides of the date line are covered. */
const ZONES = [
  'Pacific/Honolulu',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Karachi',
  'Asia/Tokyo',
  'Pacific/Auckland',
];

// ---------------------------------------------------------------- parent: fan out over zones
if (!process.env.CALENDAR_DATE_ZONE) {
  let failed = 0;
  for (const zone of ZONES) {
    const run = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], {
      env: { ...process.env, TZ: zone, CALENDAR_DATE_ZONE: zone },
      encoding: 'utf8',
    });
    const ok = run.status === 0;
    if (!ok) failed++;
    process.stdout.write(`${ok ? 'ok  ' : 'FAIL'}  ${zone.padEnd(22)}${ok ? '' : '\n' + run.stdout + run.stderr}`);
    process.stdout.write('\n');
  }
  if (failed) {
    console.error(`\n${failed} of ${ZONES.length} timezones failed.`);
    process.exit(1);
  }
  console.log(`\nAll ${ZONES.length} timezones agree on the calendar day.`);
  process.exit(0);
}

// ---------------------------------------------------------------- child: one zone, real modules
const ts = (await import('typescript')).default;

const loaded = {};
function load(file) {
  if (loaded[file]) return loaded[file];
  const source = readFileSync(path.join(LIB, file), 'utf8');
  const js = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const exported = {};
  const require_ = (spec) => {
    const name = `${spec.replace(/^\.\//, '')}.ts`;
    if (name === 'api-client.ts') {
      return { ApiError: class ApiError {}, getApiErrorMessage: () => '' };
    }
    return load(name);
  };
  new Function('exports', 'require', js)(exported, require_);
  loaded[file] = exported;
  return exported;
}

const { parseCalendarDate, formatDisplayDate } = load('date.ts');
const { formatDashboardDay } = load('dashboard-date.ts');
const { isTodoOverdue, getDaysUntilDue, getTodoDueLabel } = load('todos.ts');

const ymd = (date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// A bare day is that day on the reader's calendar, not the one before it.
for (const day of ['2026-11-24', '2026-11-25', '2026-12-01', '2027-01-01', '2026-03-08']) {
  assert.strictEqual(ymd(parseCalendarDate(day)), day, `parseCalendarDate moved ${day}`);
}

// ...and it is local midnight, so "due today" is never already in the past.
const now = new Date();
const localMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
assert.ok(parseCalendarDate(ymd(localMidnight)) >= localMidnight, 'a task due today sorts before local midnight');

// The day written on a dashboard row.
const anchor = new Date(2026, 10, 24, 9, 0, 0);
for (const [day, want] of Object.entries({
  '2026-11-23': 'Yesterday',
  '2026-11-24': 'Today',
  '2026-11-25': 'Tomorrow',
  '2026-11-26': 'Thu, Nov 26, 2026',
})) {
  assert.strictEqual(formatDashboardDay(parseCalendarDate(day), anchor), want, `dashboard row for ${day}`);
}

// The day written anywhere else.
assert.strictEqual(formatDisplayDate('2026-11-25'), 'Nov 25, 2026');
assert.strictEqual(formatDisplayDate('2026-01-01'), 'Jan 1, 2026');

// A real timestamp is still an instant. Truncating one to its date would bring the same
// off-by-one back from the other direction.
const instant = '2026-11-25T02:00:00.000Z';
assert.strictEqual(
  formatDisplayDate(instant),
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(instant)),
  'a timestamp was not read as an instant',
);

// Missing and malformed values still degrade rather than throw.
assert.strictEqual(parseCalendarDate(null), null);
assert.strictEqual(parseCalendarDate(''), null);
assert.strictEqual(formatDisplayDate(null), 'Not available');
assert.strictEqual(formatDisplayDate('not-a-date'), 'Not available');

// The task helpers share the parser, so they agree about what day it is.
const today = ymd(localMidnight);
assert.strictEqual(isTodoOverdue({ dueDate: today, status: 'pending' }), false, 'a task due today read as overdue');
assert.strictEqual(getDaysUntilDue({ dueDate: today }), 0);
assert.strictEqual(getTodoDueLabel({ dueDate: today, status: 'pending' }), 'Due today');
