import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentStatus1750330000000 implements MigrationInterface {
  name = 'AddAppointmentStatus1750330000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "appointments"
      ADD COLUMN IF NOT EXISTS "status" varchar(20) NOT NULL DEFAULT 'upcoming'
    `);
    await queryRunner.query(`
      ALTER TABLE "appointments"
      ADD CONSTRAINT "CHK_appointments_status"
      CHECK ("status" IN ('upcoming', 'pending', 'completed', 'cancelled'))
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_appointments_profile_status_date"
      ON "appointments" ("profile_id", "status", "appointment_date")
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_appointments_profile_status_date"');
    await queryRunner.query('ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "CHK_appointments_status"');
    await queryRunner.query('ALTER TABLE "appointments" DROP COLUMN IF EXISTS "status"');
  }
}
