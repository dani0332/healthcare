import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCaregiverGuideAndDocumentParity1749400000000 implements MigrationInterface {
  name = 'AddCaregiverGuideAndDocumentParity1749400000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "user_guide_progress"
      ADD COLUMN IF NOT EXISTS "completed_items" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);

    await queryRunner.query(`
      ALTER TABLE "documents"
      ADD COLUMN IF NOT EXISTS "file_path" varchar(1000),
      ADD COLUMN IF NOT EXISTS "file_type" varchar(100),
      ADD COLUMN IF NOT EXISTS "file_size" bigint,
      ADD COLUMN IF NOT EXISTS "storage_provider" varchar(100) NOT NULL DEFAULT 'cloudinary_private',
      ADD COLUMN IF NOT EXISTS "original_filename" varchar(300),
      ADD COLUMN IF NOT EXISTS "file_extension" varchar(20)
    `);

    await queryRunner.query(`
      UPDATE "documents"
      SET
        "file_path" = COALESCE("file_path", "s3_key"),
        "file_type" = COALESCE("file_type", "mime_type"),
        "file_size" = COALESCE("file_size", "file_size_bytes"),
        "original_filename" = COALESCE("original_filename", "name")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_documents_profile_created_deleted"
      ON "documents" ("profile_id", "created_at", "deleted_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_documents_profile_created_deleted"
    `);

    await queryRunner.query(`
      ALTER TABLE "documents"
      DROP COLUMN IF EXISTS "file_extension",
      DROP COLUMN IF EXISTS "original_filename",
      DROP COLUMN IF EXISTS "storage_provider",
      DROP COLUMN IF EXISTS "file_size",
      DROP COLUMN IF EXISTS "file_type",
      DROP COLUMN IF EXISTS "file_path"
    `);

    await queryRunner.query(`
      ALTER TABLE "user_guide_progress"
      DROP COLUMN IF EXISTS "completed_items"
    `);
  }
}
