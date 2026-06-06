import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandMedicationContractForParity1749301000000 implements MigrationInterface {
  name = 'ExpandMedicationContractForParity1749301000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "medications"
      ADD COLUMN IF NOT EXISTS "notes" text
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'uq_medication_doses_medication_id_scheduled_date'
        ) THEN
          ALTER TABLE "medication_doses"
          DROP CONSTRAINT "uq_medication_doses_medication_id_scheduled_date";
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_medication_doses_medication_id_scheduled_date"
      ON "medication_doses" ("medication_id", "scheduled_date")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_medication_doses_medication_id_scheduled_date"
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'uq_medication_doses_medication_id_scheduled_date'
        ) THEN
          ALTER TABLE "medication_doses"
          ADD CONSTRAINT "uq_medication_doses_medication_id_scheduled_date"
          UNIQUE ("medication_id", "scheduled_date");
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      ALTER TABLE "medications"
      DROP COLUMN IF EXISTS "notes"
    `);
  }
}
