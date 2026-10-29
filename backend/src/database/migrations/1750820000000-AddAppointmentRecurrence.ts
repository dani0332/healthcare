import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Repeating appointments.
 *
 * ## Occurrences are real rows, not expanded on read
 *
 * An appointment carries status, notes, an attachment and a reminder job. A virtual
 * occurrence can hold none of those, so marking one visit completed or attaching its letter
 * would have nowhere to go. Each occurrence is therefore an ordinary appointment row that
 * happens to point at a series, and everything already built for appointments keeps working
 * on it unchanged.
 *
 * ## `detached_from_series`
 *
 * Someone moves one visit a week later without wanting the rest to follow. That row is
 * marked detached, and regenerating the series afterwards leaves it alone. Without it, the
 * next edit to the series would silently drag that appointment back.
 *
 * `ON DELETE SET NULL` on the series: deleting the rule must not delete the visits that
 * already happened. They become ordinary appointments.
 */
export class AddAppointmentRecurrence1750820000000 implements MigrationInterface {
  name = 'AddAppointmentRecurrence1750820000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "appointment_series" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        -- daily | weekly | monthly. Stored as text rather than an enum so adding a cadence
        -- later is a code change rather than a migration on a live table.
        "frequency" varchar(20) NOT NULL,
        -- Every N of the above: 2 with 'weekly' is fortnightly.
        "interval" integer NOT NULL DEFAULT 1,
        -- The series stops at the earlier of these. At least one is always set, so a rule
        -- can never generate without end.
        "until_date" timestamptz,
        "occurrence_count" integer,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_appointment_series_interval" CHECK ("interval" >= 1 AND "interval" <= 52),
        CONSTRAINT "CHK_appointment_series_bounded" CHECK ("until_date" IS NOT NULL OR "occurrence_count" IS NOT NULL)
      )
    `);

    await queryRunner.query(`
      ALTER TABLE "appointments"
        ADD COLUMN IF NOT EXISTS "series_id" uuid REFERENCES "appointment_series"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      ALTER TABLE "appointments"
        ADD COLUMN IF NOT EXISTS "detached_from_series" boolean NOT NULL DEFAULT false
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_appointments_series" ON "appointments" ("series_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_appointments_series"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP COLUMN IF EXISTS "detached_from_series"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP COLUMN IF EXISTS "series_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "appointment_series"`);
  }
}
