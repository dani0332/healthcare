import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Records that a trial-ending reminder has gone out, so it goes out once.
 *
 * Without it, the reminder sweep has nothing to compare against: every pass over a
 * subscription whose trial ends inside the warning window would match again, and a
 * customer three days from the end of a trial would be emailed on every poll.
 *
 * Deliberately a timestamp rather than a boolean. "When were they told" is the question
 * asked when a customer says they were charged without warning, and a boolean cannot
 * answer it.
 */
export class AddTrialEndingReminder1750770000000 implements MigrationInterface {
  name = 'AddTrialEndingReminder1750770000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "subscriptions"
        ADD COLUMN IF NOT EXISTS "trial_ending_notified_at" timestamptz
    `);

    // Partial index: the sweep only ever looks at trialling rows that have not been told
    // yet, which is a small slice of the table and stays small.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_subscriptions_trial_reminder_due"
      ON "subscriptions" ("trial_ends_at")
      WHERE "trial_ending_notified_at" IS NULL AND "trial_ends_at" IS NOT NULL
    `);

    // Existing trials are backfilled as already notified. They are not: this is on purpose.
    // Shipping the sweep against live data would otherwise email every current trial at
    // once about a deadline they may have known about for weeks, and a burst of unexpected
    // billing warnings is worse than the first cohort not getting one.
    await queryRunner.query(`
      UPDATE "subscriptions"
      SET "trial_ending_notified_at" = now()
      WHERE "trial_ends_at" IS NOT NULL AND "trial_ending_notified_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_subscriptions_trial_reminder_due"`);
    await queryRunner.query(`ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "trial_ending_notified_at"`);
  }
}
