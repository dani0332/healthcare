import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Emergency contacts after the first one show on a LunaTag by default.
 *
 * `show_additional_emergency_contacts` shipped false, so a family could add a second and
 * third number to a care profile, see them listed there, and publish a tag that named only
 * the first. The reported symptom was "enabling or disabling an emergency contact for the
 * LunaTag does not work": there was one switch for all of the extra contacts, it was off,
 * and nothing on the profile page said so.
 *
 * As with the three fields before it, the TypeScript default cannot reach this: the column
 * is NOT NULL with a database default of false, so the `?? QR_VISIBILITY_DEFAULTS` fallback
 * never fires. The default moves here and existing rows are backfilled.
 *
 * Visibility is now per contact as well -- a `showOnTag` flag inside each stored contact,
 * absent meaning visible -- so hiding one number no longer means hiding the rest. This
 * column stays as the profile-wide switch above those.
 */
export class ShowAdditionalEmergencyContactsOnLunaTag1750910000000 implements MigrationInterface {
  name = 'ShowAdditionalEmergencyContactsOnLunaTag1750910000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "qr_visibility" ALTER COLUMN "show_additional_emergency_contacts" SET DEFAULT true`,
    );
    await queryRunner.query(
      `UPDATE "qr_visibility" SET "show_additional_emergency_contacts" = true WHERE "show_additional_emergency_contacts" = false`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // The default only. Switching every tag back would also undo choices made deliberately
    // after this ran, and nothing records which were which.
    await queryRunner.query(
      `ALTER TABLE "qr_visibility" ALTER COLUMN "show_additional_emergency_contacts" SET DEFAULT false`,
    );
  }
}
