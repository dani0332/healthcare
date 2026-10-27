import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * A per-user token for subscribing to appointments from an external calendar.
 *
 * Calendar applications fetch a feed on their own schedule with no session and no way to
 * complete a sign-in, so the URL itself has to carry the authorisation. The token is the
 * credential: long, random, and revocable by replacing it, which is why it lives in a
 * column that can be rewritten rather than being derived from the user id.
 *
 * Null means the user has never opened the subscribe panel. The feed is created on demand,
 * so an account that never subscribes never has a live URL to leak.
 */
export class AddCalendarFeedToken1750780000000 implements MigrationInterface {
  name = 'AddCalendarFeedToken1750780000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD COLUMN IF NOT EXISTS "calendar_feed_token" varchar(128),
        ADD COLUMN IF NOT EXISTS "calendar_feed_token_created_at" timestamptz
    `);

    // The lookup on every feed fetch is by token alone, and it must match at most one user.
    // Partial, because the overwhelming majority of rows are null and a null token is not
    // a value that should collide with anything.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_users_calendar_feed_token"
      ON "users" ("calendar_feed_token") WHERE "calendar_feed_token" IS NOT NULL
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_users_calendar_feed_token"`);
    await queryRunner.query(`
      ALTER TABLE "users"
        DROP COLUMN IF EXISTS "calendar_feed_token_created_at",
        DROP COLUMN IF EXISTS "calendar_feed_token"
    `);
  }
}
