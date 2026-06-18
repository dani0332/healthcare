import { MigrationInterface, QueryRunner } from 'typeorm';

export class MakeAuditLogsAppendOnly1749900000000 implements MigrationInterface {
  name = 'MakeAuditLogsAppendOnly1749900000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "audit_logs"
      ADD COLUMN IF NOT EXISTS "user_name" varchar(255)
    `);

    await queryRunner.query(`
      UPDATE "audit_logs"
      SET "user_name" = COALESCE("user_name", "user_email")
      WHERE "user_name" IS NULL
    `);

    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'audit_logs are append-only';
      END;
      $$ LANGUAGE plpgsql
    `);

    await queryRunner.query(`DROP TRIGGER IF EXISTS "TRG_audit_logs_no_update" ON "audit_logs"`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS "TRG_audit_logs_no_delete" ON "audit_logs"`);

    await queryRunner.query(`
      CREATE TRIGGER "TRG_audit_logs_no_update"
      BEFORE UPDATE ON "audit_logs"
      FOR EACH ROW
      EXECUTE FUNCTION prevent_audit_log_mutation()
    `);

    await queryRunner.query(`
      CREATE TRIGGER "TRG_audit_logs_no_delete"
      BEFORE DELETE ON "audit_logs"
      FOR EACH ROW
      EXECUTE FUNCTION prevent_audit_log_mutation()
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TRIGGER IF EXISTS "TRG_audit_logs_no_delete" ON "audit_logs"`);
    await queryRunner.query(`DROP TRIGGER IF EXISTS "TRG_audit_logs_no_update" ON "audit_logs"`);
    await queryRunner.query(`DROP FUNCTION IF EXISTS prevent_audit_log_mutation`);
    await queryRunner.query(`ALTER TABLE "audit_logs" DROP COLUMN IF EXISTS "user_name"`);
  }
}
