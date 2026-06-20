import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddOnboardingActiveProfile1750310000000 implements MigrationInterface {
  name = 'AddOnboardingActiveProfile1750310000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "user_guide_progress" ADD COLUMN IF NOT EXISTS "active_profile_id" uuid NULL`);
    await queryRunner.query(`
      DO $$ BEGIN
        ALTER TABLE "user_guide_progress"
          ADD CONSTRAINT "FK_user_guide_progress_active_profile"
          FOREIGN KEY ("active_profile_id") REFERENCES "care_profiles"("id") ON DELETE SET NULL;
      EXCEPTION WHEN duplicate_object THEN NULL;
      END $$
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_user_guide_progress_active_profile" ON "user_guide_progress" ("active_profile_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_user_guide_progress_active_profile"`);
    await queryRunner.query(`ALTER TABLE "user_guide_progress" DROP CONSTRAINT IF EXISTS "FK_user_guide_progress_active_profile"`);
    await queryRunner.query(`ALTER TABLE "user_guide_progress" DROP COLUMN IF EXISTS "active_profile_id"`);
  }
}
