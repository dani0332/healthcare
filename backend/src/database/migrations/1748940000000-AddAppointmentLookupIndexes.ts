import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAppointmentLookupIndexes1748940000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_appointments_profile_date_deleted"
      ON "appointments" ("profile_id", "appointment_date", "deleted_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_appointments_profile_date_deleted"');
  }
}
