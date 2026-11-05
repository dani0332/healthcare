import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The sign-in before this one.
 *
 * Settings shows a "Last Login" row, and it was always the current session: `last_login_at`
 * is written the moment a sign-in completes, so by the time anyone reads the page it says
 * what they are doing right now. That is not what the row is for -- somebody reads it to
 * check whether the account was used when they were not using it -- and it made the row look
 * every bit as fabricated as the hardcoded "Today, 8:45 AM" it replaced.
 *
 * `last_login_at` keeps its meaning, because the rest of the system relies on it. The value
 * it held before being overwritten moves here first, and that is what Settings reads.
 *
 * Backfilled from `last_login_at` rather than left null: for an account that has signed in
 * before, its previous sign-in is a closer answer than no answer at all, and the alternative
 * is every existing account reading "First sign-in" until it signs in twice more.
 */
export class AddPreviousLoginAt1750880000000 implements MigrationInterface {
  name = 'AddPreviousLoginAt1750880000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD COLUMN IF NOT EXISTS "previous_login_at" timestamptz
    `);
    await queryRunner.query(`
      UPDATE "users" SET "previous_login_at" = "last_login_at" WHERE "previous_login_at" IS NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "previous_login_at"`);
  }
}
