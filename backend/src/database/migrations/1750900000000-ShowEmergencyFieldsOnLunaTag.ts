import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Pinned notes, preferred hospital and directive availability show on a LunaTag by default.
 *
 * All three shipped off. The data was being collected, the public card knew how to render
 * it, and the API carried it -- gated on three toggles nobody had any reason to go looking
 * for. So a care profile with "hard of hearing on the left" pinned to it, and St. Mary's
 * named as its preferred hospital, published a tag that mentioned neither.
 *
 * The TypeScript defaults alone could not fix it: these columns are NOT NULL with a database
 * default of false, so the `?? QR_VISIBILITY_DEFAULTS` fallback in the mapper never fires.
 * The default has to move here.
 *
 * Existing rows are backfilled. A row sitting at false cannot be told apart from one somebody
 * deliberately switched off -- the column has never been nullable, so there is no "not yet
 * chosen" state to preserve. Backfilling is the reading that matches what the product is
 * for: a tag is read by a responder standing over somebody who cannot answer questions, and
 * these three are among the few things worth knowing then. Every one of them remains a
 * toggle the profile owner can switch off again.
 *
 * `show_medical_directives` publishes availability only -- "Medical Directive: on file" --
 * and never the document, which stays behind the Document Vault's signed links.
 */
export class ShowEmergencyFieldsOnLunaTag1750900000000 implements MigrationInterface {
  name = 'ShowEmergencyFieldsOnLunaTag1750900000000';

  private readonly columns = ['show_pinned_notes', 'show_preferred_hospital', 'show_medical_directives'];

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const column of this.columns) {
      await queryRunner.query(`ALTER TABLE "qr_visibility" ALTER COLUMN "${column}" SET DEFAULT true`);
      await queryRunner.query(`UPDATE "qr_visibility" SET "${column}" = true WHERE "${column}" = false`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    // Only the default is restored. Switching every tag back to false would also undo
    // choices made deliberately after this ran, and there is no record of which were which.
    for (const column of this.columns) {
      await queryRunner.query(`ALTER TABLE "qr_visibility" ALTER COLUMN "${column}" SET DEFAULT false`);
    }
  }
}
