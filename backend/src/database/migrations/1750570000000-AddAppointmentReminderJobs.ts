import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentReminderJobs1750570000000 implements MigrationInterface {
  name = 'AddAppointmentReminderJobs1750570000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "appointment_reminder_jobs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "appointment_id" uuid NOT NULL,
        "scheduled_at" timestamptz NOT NULL,
        "status" varchar(20) NOT NULL DEFAULT 'pending',
        "attempts" integer NOT NULL DEFAULT 0,
        "locked_at" timestamptz,
        "sent_at" timestamptz,
        "last_error" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_appointment_reminder_jobs_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_appointment_reminder_jobs_appointment_id" UNIQUE ("appointment_id"),
        CONSTRAINT "CHK_appointment_reminder_jobs_status"
          CHECK ("status" IN ('pending', 'processing', 'sent', 'skipped', 'failed')),
        CONSTRAINT "FK_appointment_reminder_jobs_appointment_id"
          FOREIGN KEY ("appointment_id") REFERENCES "appointments"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_appointment_reminder_jobs_due"
      ON "appointment_reminder_jobs" ("status", "scheduled_at")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_appointment_reminder_jobs_due"');
    await queryRunner.query('DROP TABLE IF EXISTS "appointment_reminder_jobs"');
  }
}
