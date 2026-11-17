import { MedicationsService } from './medications.service';

/**
 * The day boundaries a dose query is filtered on, read off the query the service actually
 * builds.
 *
 * This guards one specific, invisible mistake, and the only way to see it is to look at the
 * SQL. On 12 November 2026 the dashboard's "Today's Medications" list carried a row labelled
 * "Yesterday 9:00 PM" — on a card whose heading says today, fed by an endpoint asked for
 * `start=today&end=today`.
 *
 * The lower bound read:
 *
 *     COALESCE(scheduled_at, taken_at) >= CAST(:start AS date) AT TIME ZONE :zone
 *
 * Postgres has no `date AT TIME ZONE` operator. It resolves that by promoting the `date` to
 * `timestamptz` — midnight **UTC** — and then rendering that instant in the named zone,
 * which produces a `timestamp without time zone`. For `America/New_York` that is
 * `2026-11-11 19:00`, and comparing it against a `timestamptz` column reads it back as 19:00
 * **UTC**. The bound landed five hours before the day it named, in the wrong direction.
 *
 * The upper bound was right by accident: `date + interval` already yields a plain
 * `timestamp`, so `AT TIME ZONE` interpreted it *in* the zone, as intended. One bound wrong
 * and one right is why a day's window ran from 19:00 the previous evening to midnight local
 * instead of covering the day it was asked for.
 *
 * These assert on the generated clauses rather than on rows, because the failure is a type
 * coercion: the wrong query returns rows, runs quickly, and raises nothing anywhere.
 */
describe('the day window on dose queries', () => {
  function buildService() {
    const clauses: string[] = [];

    const builder: Record<string, unknown> = {};
    for (const key of [
      'leftJoin',
      'innerJoin',
      'addSelect',
      'select',
      'from',
      'where',
      'orderBy',
      'addOrderBy',
      'offset',
      'limit',
      'take',
    ]) {
      builder[key] = () => builder;
    }
    builder.andWhere = (clause: string) => {
      clauses.push(clause);
      return builder;
    };
    builder.getMany = async () => [];
    builder.getRawOne = async () => ({});

    const doseRepository = { createQueryBuilder: () => builder };
    const service = new MedicationsService(
      { createQueryBuilder: () => builder } as never,
      doseRepository as never,
      { save: async () => ({}), create: (value: unknown) => value } as never,
      { findOne: async () => null } as never,
      {
        requireProfilePermission: async () => ({ id: 'profile-1', ownerId: 'user-1' }),
      } as never,
      {} as never,
      {
        resolveProfileTimezone: async () => 'America/New_York',
        resolveOwnerTimezone: async () => 'America/New_York',
      } as never,
      {} as never,
    );

    jest.spyOn(service as never, 'logAudit').mockResolvedValue(undefined as never);
    jest.spyOn(service as never, 'requireAccessibleMedication').mockResolvedValue({
      id: 'med-1',
      profileId: 'profile-1',
    } as never);

    return { service, clauses };
  }

  const context = { userId: 'user-1', userEmail: 'a@b.c', ipAddress: null, userAgent: null };

  it.each([
    [
      'listProfileDoses',
      async (service: MedicationsService) =>
        service.listProfileDoses('user-1', { profileId: 'profile-1', start: '2026-11-12', end: '2026-11-12' } as never, context),
      'start',
      'end',
    ],
    [
      'getDoses',
      async (service: MedicationsService) => service.getDoses('user-1', 'med-1', { date: '2026-11-12' } as never, context),
      'startDate',
      'endDate',
    ],
  ])('%s reads both bounds as wall-clock time in the care profile zone', async (_name, run, lower, upper) => {
    const { service, clauses } = buildService();
    await run(service);

    const sql = clauses.join(' ');
    expect(sql).toContain(`CAST(:${lower} AS timestamp) AT TIME ZONE :zone`);
    expect(sql).toContain(`(CAST(:${upper} AS timestamp) + INTERVAL '1 day') AT TIME ZONE :zone`);

    // `CAST(… AS date) AT TIME ZONE …` is the regression, spelled out so that a future
    // simplification back to it fails here rather than in somebody's medication list.
    expect(sql).not.toMatch(/CAST\(:[a-zA-Z]+ AS date\) AT TIME ZONE/);

    // An ad-hoc dose has a null `scheduled_at`; filtering on that column alone silently
    // drops every one of them and the endpoint appears to have lost history.
    expect(sql).toContain('COALESCE(dose.scheduled_at, dose.taken_at)');
  });
});
