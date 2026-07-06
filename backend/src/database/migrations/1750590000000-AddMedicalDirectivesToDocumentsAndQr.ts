import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMedicalDirectivesToDocumentsAndQr1750590000000 implements MigrationInterface {
  name = 'AddMedicalDirectivesToDocumentsAndQr1750590000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TYPE "public"."documents_category_enum"
      ADD VALUE IF NOT EXISTS 'advanced-directive'
    `);
    await queryRunner.query(`
      ALTER TYPE "public"."documents_category_enum"
      ADD VALUE IF NOT EXISTS 'dnr'
    `);
    await queryRunner.query(`
      ALTER TYPE "public"."documents_category_enum"
      ADD VALUE IF NOT EXISTS 'healthcare-poa'
    `);
    await queryRunner.query(`
      ALTER TYPE "public"."documents_category_enum"
      ADD VALUE IF NOT EXISTS 'polst-molst'
    `);
    await queryRunner.query(`
      ALTER TABLE "qr_visibility"
      ADD COLUMN IF NOT EXISTS "show_medical_directives" boolean NOT NULL DEFAULT false
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "qr_visibility"
      DROP COLUMN IF EXISTS "show_medical_directives"
    `);
  }
}
