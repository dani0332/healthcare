import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Contacts that are a business rather than a person.
 *
 * "Paramount Landscapers" has no first name and no last name, and the form required both. It
 * could be squeezed into the organization field with the person fields left blank, except
 * `first_name` was NOT NULL — so the only way to save one was to invent a first name for a
 * company.
 *
 * `first_name` becomes nullable and `contact_type` says which shape a row is. Existing rows
 * are all individuals, which is what the default backfills, so nothing already saved changes
 * meaning.
 *
 * The business name lives in the existing `organization` column rather than a new one: a
 * medical contact at a hospital already puts the hospital there, and a second column for the
 * same fact would give two places to disagree about who somebody works for.
 */
export class AddContactType1750870000000 implements MigrationInterface {
  name = 'AddContactType1750870000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "contacts"
        ADD COLUMN IF NOT EXISTS "contact_type" varchar(20) NOT NULL DEFAULT 'individual'
    `);
    await queryRunner.query(`ALTER TABLE "contacts" ALTER COLUMN "first_name" DROP NOT NULL`);

    // A row must be identifiable as something: a person needs a first name, a business needs
    // a name to trade under. Without this an empty contact saves cleanly and shows as blank.
    await queryRunner.query(`
      ALTER TABLE "contacts"
        ADD CONSTRAINT "CHK_contacts_named" CHECK (
          ("contact_type" = 'individual' AND "first_name" IS NOT NULL AND length(btrim("first_name")) > 0)
          OR ("contact_type" = 'organization' AND "organization" IS NOT NULL AND length(btrim("organization")) > 0)
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "contacts" DROP CONSTRAINT IF EXISTS "CHK_contacts_named"`);
    // Organization rows have no first name, so they are given one from their own name before
    // the column goes back to NOT NULL; otherwise the migration fails on its own data.
    await queryRunner.query(`
      UPDATE "contacts" SET "first_name" = COALESCE("organization", 'Contact') WHERE "first_name" IS NULL
    `);
    await queryRunner.query(`ALTER TABLE "contacts" ALTER COLUMN "first_name" SET NOT NULL`);
    await queryRunner.query(`ALTER TABLE "contacts" DROP COLUMN IF EXISTS "contact_type"`);
  }
}
