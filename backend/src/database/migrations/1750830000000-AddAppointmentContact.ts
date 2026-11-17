import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The contact to reach about an appointment.
 *
 * A reference to a contact row rather than a copied name and number. Copying would mean a
 * clinic that changes its phone number leaves every appointment booked before that day
 * holding the old one, with nothing to say which is current.
 *
 * `ON DELETE SET NULL`: removing a contact must not remove the visits arranged through them.
 * The appointment stays, simply with nobody attached.
 *
 * Only contacts linked to the same care profile may be attached, which the service enforces.
 * The column cannot express that on its own — a contact's `profile_id` is nullable — and a
 * trigger to check it would put the rule in two places.
 */
export class AddAppointmentContact1750830000000 implements MigrationInterface {
  name = 'AddAppointmentContact1750830000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "appointments"
        ADD COLUMN IF NOT EXISTS "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_appointments_contact" ON "appointments" ("contact_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_appointments_contact"`);
    await queryRunner.query(`ALTER TABLE "appointments" DROP COLUMN IF EXISTS "contact_id"`);
  }
}
