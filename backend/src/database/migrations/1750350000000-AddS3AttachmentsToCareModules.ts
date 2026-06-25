import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddS3AttachmentsToCareModules1750350000000 implements MigrationInterface {
  name = 'AddS3AttachmentsToCareModules1750350000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "medications"
        ADD COLUMN IF NOT EXISTS "attachment_key" character varying(600),
        ADD COLUMN IF NOT EXISTS "attachment_filename" character varying(255),
        ADD COLUMN IF NOT EXISTS "attachment_mime_type" character varying(120),
        ADD COLUMN IF NOT EXISTS "attachment_size" bigint
    `);

    await queryRunner.query(`
      ALTER TABLE "bills"
        ADD COLUMN IF NOT EXISTS "receipt_key" character varying(600),
        ADD COLUMN IF NOT EXISTS "receipt_filename" character varying(255),
        ADD COLUMN IF NOT EXISTS "receipt_mime_type" character varying(120),
        ADD COLUMN IF NOT EXISTS "receipt_size" bigint
    `);

    await queryRunner.query(`
      ALTER TABLE "appointments"
        ADD COLUMN IF NOT EXISTS "attachment_key" character varying(600),
        ADD COLUMN IF NOT EXISTS "attachment_filename" character varying(255),
        ADD COLUMN IF NOT EXISTS "attachment_mime_type" character varying(120),
        ADD COLUMN IF NOT EXISTS "attachment_size" bigint
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "appointments"
        DROP COLUMN IF EXISTS "attachment_size",
        DROP COLUMN IF EXISTS "attachment_mime_type",
        DROP COLUMN IF EXISTS "attachment_filename",
        DROP COLUMN IF EXISTS "attachment_key"
    `);

    await queryRunner.query(`
      ALTER TABLE "bills"
        DROP COLUMN IF EXISTS "receipt_size",
        DROP COLUMN IF EXISTS "receipt_mime_type",
        DROP COLUMN IF EXISTS "receipt_filename",
        DROP COLUMN IF EXISTS "receipt_key"
    `);

    await queryRunner.query(`
      ALTER TABLE "medications"
        DROP COLUMN IF EXISTS "attachment_size",
        DROP COLUMN IF EXISTS "attachment_mime_type",
        DROP COLUMN IF EXISTS "attachment_filename",
        DROP COLUMN IF EXISTS "attachment_key"
    `);
  }
}
