import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Put `contacts.first_name` back to nullable, and repair the rows that were forced.
 *
 * `AddContactType1750870000000` already dropped this NOT NULL so a contact could be a
 * business rather than a person. It did not stick: `SchemaCompatibilityService` runs on
 * `onApplicationBootstrap`, which is *after* migrations, and it re-applied
 * `ALTER COLUMN "first_name" SET NOT NULL` on every single start. So the migration ran, was
 * recorded, and was undone again a second later — in every environment, every deploy.
 *
 * The visible symptom was that saving any Organization contact failed. The insert sets
 * `first_name` to null for a business, Postgres raised 23502, and the UI said "We could not
 * save this contact." Reading the schema afterwards was no help either, because by then the
 * migration history showed the column as nullable and the column was not.
 *
 * The boot-time statement is gone. This migration is what repairs the databases it already
 * tightened, since `AddContactType` will not run again on them.
 *
 * `CHK_contacts_named` is the rule that matters and is already in place: a row needs a first
 * name if it is a person, or an organization name if it is a business. Nothing here weakens
 * that.
 */
export class RestoreNullableContactFirstName1750930000000 implements MigrationInterface {
  name = 'RestoreNullableContactFirstName1750930000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "contacts" ALTER COLUMN "first_name" DROP NOT NULL`);

    /*
      Organizations saved before the column was tightened carry a placeholder first name.

      While `first_name` was NOT NULL the only way to store a business was to put something
      in it, so those rows read "Paramount Landscapers Paramount Landscapers" or, worse,
      "Contact". Clearing it for rows that are already marked as organizations lets the
      display name fall back to the organization, which is what it is for.

      Scoped to `contact_type = 'organization'` so no person's name is touched, and guarded
      on the column existing so this is safe against a database that somehow lacks it.
    */
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'contacts' AND column_name = 'contact_type'
        ) THEN
          EXECUTE 'UPDATE "contacts"
                   SET "first_name" = NULL, "last_name" = NULL
                   WHERE "contact_type" = ''organization''
                     AND "organization" IS NOT NULL
                     AND length(btrim("organization")) > 0';
        END IF;
      END
      $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    /*
      Deliberately not re-applying the NOT NULL.

      Rolling back would have to invent a first name for every organization on the account,
      which is the exact damage this migration exists to undo, and the older build it would
      be rolling back to is the one that could not save an organization anyway. A nullable
      column is readable by both builds; a forced one is not.
    */
  }
}
