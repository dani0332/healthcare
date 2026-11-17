import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Which notices a person has already seen.
 *
 * There is no notifications table behind the bell and this does not invent one. Every notice
 * is still derived from something the app already tracks — an overdue task, an appointment
 * this week — so the only thing missing was a record of what had been read. Storing the
 * read side rather than the notices themselves means a notice cannot drift out of step with
 * the thing it describes: delete the task and its notice is gone, read row and all.
 *
 * Keyed by an opaque string rather than a foreign key, because one notice may be about a
 * todo and the next about an appointment, and a column that could point at either would
 * point at neither. The key is built by the client from the same values it renders.
 *
 * Read state is per user, not per profile: two people sharing a care circle read their own
 * notices, and marking one read for everybody would hide it from the person who has not
 * seen it.
 */
export class AddNotificationReads1750860000000 implements MigrationInterface {
  name = 'AddNotificationReads1750860000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notification_reads" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        -- The care profile the notice was about, so switching profiles does not show one
        -- person's read state against another's notices.
        "profile_id" uuid REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        "notice_key" varchar(200) NOT NULL,
        "read_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_notification_reads_user_profile_key" UNIQUE ("user_id", "profile_id", "notice_key")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_notification_reads_lookup"
        ON "notification_reads" ("user_id", "profile_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_notification_reads_lookup"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "notification_reads"`);
  }
}
