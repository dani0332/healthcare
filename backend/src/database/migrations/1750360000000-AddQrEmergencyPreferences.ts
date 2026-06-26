import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQrEmergencyPreferences1750360000000 implements MigrationInterface {
  name = 'AddQrEmergencyPreferences1750360000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "qr_visibility"
        ADD COLUMN IF NOT EXISTS "preferred_hospital_name" character varying(200),
        ADD COLUMN IF NOT EXISTS "preferred_hospital_location" character varying(300),
        ADD COLUMN IF NOT EXISTS "language" character varying(80),
        ADD COLUMN IF NOT EXISTS "extra_emergency_contacts" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "qr_visibility"
        DROP COLUMN IF EXISTS "extra_emergency_contacts",
        DROP COLUMN IF EXISTS "language",
        DROP COLUMN IF EXISTS "preferred_hospital_location",
        DROP COLUMN IF EXISTS "preferred_hospital_name"
    `);
  }
}
