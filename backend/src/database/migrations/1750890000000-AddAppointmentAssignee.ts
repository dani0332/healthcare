import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Who in the care circle is taking this appointment.
 *
 * The appointment form offered a "Contact" field, which attaches the clinic or the doctor --
 * useful for phoning ahead, and no answer at all to the question the circle actually asks
 * each other, which is who is going. That was being worked out in messages and then
 * forgotten.
 *
 * Points at `care_circle_members` rather than `users`: the person going has to be somebody
 * with access to this care profile, and membership is the thing that says so. `ON DELETE SET
 * NULL` because removing somebody from a circle should unassign their appointments, not
 * delete them.
 */
export class AddAppointmentAssignee1750890000000 implements MigrationInterface {
  name = 'AddAppointmentAssignee1750890000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "appointments"
        ADD COLUMN IF NOT EXISTS "assigned_member_id" uuid
    `);
    await queryRunner.query(`
      ALTER TABLE "appointments"
        ADD CONSTRAINT "FK_appointments_assigned_member"
        FOREIGN KEY ("assigned_member_id") REFERENCES "care_circle_members"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_appointments_assigned_member"
        ON "appointments" ("assigned_member_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_appointments_assigned_member"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP CONSTRAINT IF EXISTS "FK_appointments_assigned_member"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP COLUMN IF EXISTS "assigned_member_id"`);
  }
}
