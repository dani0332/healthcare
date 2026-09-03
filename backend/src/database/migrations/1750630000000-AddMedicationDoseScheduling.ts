import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Turns `medication_doses` from a log of what was taken into a schedule of what is due.
 *
 * `scheduled_at` is deliberately **nullable**: a null marks an ad-hoc dose, which is what
 * every pre-migration row is — they were all written after the fact by `recordDose`. No
 * backfill copies `taken_at` into `scheduled_at`; doing so would violate the new unique
 * index, because two doses logged in the same minute carry byte-identical `taken_at`.
 *
 * `scheduled_date` is dropped in the same migration. It was pure derived data — the only
 * writer computed it as `takenAt.toISOString().slice(0, 10)` — so `down()` reconstructs it
 * exactly from `taken_at` and no information is lost.
 */
export class AddMedicationDoseScheduling1750630000000 implements MigrationInterface {
  name = 'AddMedicationDoseScheduling1750630000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      ADD COLUMN IF NOT EXISTS "scheduled_at" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      ADD COLUMN IF NOT EXISTS "created_at" timestamptz NOT NULL DEFAULT now()
    `);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now()
    `);

    await queryRunner.query(`
      ALTER TABLE "users"
      ADD COLUMN IF NOT EXISTS "timezone" varchar(64)
    `);

    await queryRunner.query(`
      ALTER TABLE "medications"
      ADD COLUMN IF NOT EXISTS "start_at" timestamptz
    `);

    await queryRunner.query(`
      ALTER TABLE "medications"
      ADD COLUMN IF NOT EXISTS "end_at" timestamptz
    `);

    // A skipped dose was never taken.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'CHK_medication_doses_skipped_not_taken'
        ) THEN
          ALTER TABLE "medication_doses"
          ADD CONSTRAINT "CHK_medication_doses_skipped_not_taken"
          CHECK  (NOT ("skipped" AND "taken_at" IS NOT NULL));
        END IF;
      END $$;
    `);

    // An ad-hoc dose cannot be skipped — there is no slot to decline.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'CHK_medication_doses_adhoc_not_skipped'
        ) THEN
          ALTER TABLE "medication_doses"
          ADD CONSTRAINT "CHK_medication_doses_adhoc_not_skipped"
          CHECK ("scheduled_at" IS NOT NULL OR NOT "skipped");
        END IF;
      END $$;
    `);

    // A row is either scheduled or a record of something taken. Never neither.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_constraint
          WHERE conname = 'CHK_medication_doses_scheduled_or_taken'
        ) THEN
          ALTER TABLE "medication_doses"
          ADD CONSTRAINT "CHK_medication_doses_scheduled_or_taken"
          CHECK ("scheduled_at" IS NOT NULL OR "taken_at" IS NOT NULL);
        END IF;
      END $$;
    `);

    // Makes generation idempotent in the database rather than in application logic.
    // Postgres treats NULLs as distinct, so ad-hoc rows fall outside this automatically.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_medication_doses_medication_id_scheduled_at"
      ON "medication_doses" ("medication_id", "scheduled_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_medication_doses_profile_id_scheduled_at"
      ON "medication_doses" ("profile_id", "scheduled_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_medication_doses_medication_id_scheduled_at"
      ON "medication_doses" ("medication_id", "scheduled_at")
    `);

    await queryRunner.query(`
      DROP INDEX IF EXISTS "IDX_medication_doses_medication_id_scheduled_date"
    `);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      DROP COLUMN IF EXISTS "scheduled_date"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Rebuild `scheduled_date` exactly as the old writer produced it: the UTC calendar
    // day of `taken_at`. Rows with neither timestamp cannot exist under the CHECK added
    // above, so `scheduled_at` covers anything `taken_at` does not.
    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      ADD COLUMN IF NOT EXISTS "scheduled_date" date
    `);

    await queryRunner.query(`
      UPDATE "medication_doses"
      SET "scheduled_date" = (COALESCE("taken_at", "scheduled_at") AT TIME ZONE 'UTC')::date
      WHERE "scheduled_date" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      ALTER COLUMN "scheduled_date" SET NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_medication_doses_medication_id_scheduled_date"
      ON "medication_doses" ("medication_id", "scheduled_date")
    `);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_medication_doses_medication_id_scheduled_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_medication_doses_profile_id_scheduled_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_medication_doses_medication_id_scheduled_at"`);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      DROP CONSTRAINT IF EXISTS "CHK_medication_doses_scheduled_or_taken"
    `);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      DROP CONSTRAINT IF EXISTS "CHK_medication_doses_adhoc_not_skipped"
    `);

    await queryRunner.query(`
      ALTER TABLE "medication_doses"
      DROP CONSTRAINT IF EXISTS "CHK_medication_doses_skipped_not_taken"
    `);

    await queryRunner.query(`ALTER TABLE "medications" DROP COLUMN IF EXISTS "end_at"`);
    await queryRunner.query(`ALTER TABLE "medications" DROP COLUMN IF EXISTS "start_at"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN IF EXISTS "timezone"`);

    await queryRunner.query(`ALTER TABLE "medication_doses" DROP COLUMN IF EXISTS "updated_at"`);
    await queryRunner.query(`ALTER TABLE "medication_doses" DROP COLUMN IF EXISTS "created_at"`);
    await queryRunner.query(`ALTER TABLE "medication_doses" DROP COLUMN IF EXISTS "scheduled_at"`);
  }
}
