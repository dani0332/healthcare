import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddQrEmergencyDetailVisibility1750550000000 implements MigrationInterface {
  name = 'AddQrEmergencyDetailVisibility1750550000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "qr_visibility"
        ADD COLUMN IF NOT EXISTS "show_preferred_hospital" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "show_preferred_language" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "show_additional_emergency_contacts" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "qr_visibility"
        DROP COLUMN IF EXISTS "show_additional_emergency_contacts",
        DROP COLUMN IF EXISTS "show_preferred_language",
        DROP COLUMN IF EXISTS "show_preferred_hospital"
    `);
  }
}
