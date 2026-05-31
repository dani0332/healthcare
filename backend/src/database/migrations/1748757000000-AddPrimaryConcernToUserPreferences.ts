import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPrimaryConcernToUserPreferences1748757000000 implements MigrationInterface {
  name = 'AddPrimaryConcernToUserPreferences1748757000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user_preferences"
      ADD COLUMN IF NOT EXISTS "primary_concern" varchar(50)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user_preferences"
      DROP COLUMN IF EXISTS "primary_concern"
    `);
  }
}
