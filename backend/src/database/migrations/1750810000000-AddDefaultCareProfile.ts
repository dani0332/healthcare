import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The care profile an account opens on.
 *
 * With more than one profile the app picked whichever came back first, so a caregiver whose
 * day is mostly about one relative had to switch after every sign-in, and the dashboard could
 * open on someone they rarely look at.
 *
 * `ON DELETE SET NULL` rather than CASCADE: deleting a care profile must not delete the
 * preferences row along with the account's notification settings and onboarding state. The
 * account simply falls back to choosing automatically again.
 */
export class AddDefaultCareProfile1750810000000 implements MigrationInterface {
  name = 'AddDefaultCareProfile1750810000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user_preferences"
        ADD COLUMN IF NOT EXISTS "default_profile_id" uuid
        REFERENCES "care_profiles"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_user_preferences_default_profile"
      ON "user_preferences" ("default_profile_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_preferences_default_profile"`);
    await queryRunner.query(`ALTER TABLE "user_preferences" DROP COLUMN IF EXISTS "default_profile_id"`);
  }
}
