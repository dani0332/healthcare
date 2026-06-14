import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddContactsAndBillsParity1749800000000 implements MigrationInterface {
  name = 'AddContactsAndBillsParity1749800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "contacts"
      ADD COLUMN IF NOT EXISTS "owner_id" uuid,
      ADD COLUMN IF NOT EXISTS "category" varchar(40) NOT NULL DEFAULT 'general',
      ADD COLUMN IF NOT EXISTS "first_name" varchar(120),
      ADD COLUMN IF NOT EXISTS "last_name" varchar(120),
      ADD COLUMN IF NOT EXISTS "organization" varchar(200),
      ADD COLUMN IF NOT EXISTS "title" varchar(120),
      ADD COLUMN IF NOT EXISTS "phone_alt" varchar(50),
      ADD COLUMN IF NOT EXISTS "city" varchar(120),
      ADD COLUMN IF NOT EXISTS "state" varchar(120),
      ADD COLUMN IF NOT EXISTS "zip" varchar(20),
      ADD COLUMN IF NOT EXISTS "is_favorite" boolean NOT NULL DEFAULT false
    `);

    await queryRunner.query(`
      ALTER TABLE "bills"
      ADD COLUMN IF NOT EXISTS "paid_date" date
    `);

    await queryRunner.query(`
      ALTER TABLE "contacts"
      ALTER COLUMN "profile_id" DROP NOT NULL
    `);

    await queryRunner.query(`
      UPDATE "contacts" AS contact
      SET
        "owner_id" = COALESCE(contact."owner_id", profile."owner_id"),
        "first_name" = COALESCE(
          contact."first_name",
          NULLIF(split_part(COALESCE(contact."name", ''), ' ', 1), ''),
          'Contact'
        ),
        "last_name" = COALESCE(
          contact."last_name",
          NULLIF(btrim(substr(COALESCE(contact."name", ''), length(split_part(COALESCE(contact."name", ''), ' ', 1)) + 1)), '')
        ),
        "title" = COALESCE(contact."title", NULLIF(contact."relationship", '')),
        "category" = COALESCE(NULLIF(contact."category", ''), 'general'),
        "is_favorite" = COALESCE(contact."is_favorite", false)
      FROM "care_profiles" AS profile
      WHERE contact."profile_id" = profile."id"
    `);

    await queryRunner.query(`
      UPDATE "contacts"
      SET
        "first_name" = COALESCE("first_name", 'Contact'),
        "category" = COALESCE(NULLIF("category", ''), 'general'),
        "is_favorite" = COALESCE("is_favorite", false)
      WHERE "first_name" IS NULL OR "category" IS NULL
    `);

    await queryRunner.query(`
      ALTER TABLE "contacts"
      ALTER COLUMN "first_name" SET NOT NULL
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contacts_owner_category_favorite"
      ON "contacts" ("owner_id", "category", "is_favorite")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_contacts_profile_favorite"
      ON "contacts" ("profile_id", "is_favorite", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bills_profile_due_status"
      ON "bills" ("profile_id", "due_date", "status")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_bills_profile_paid_date"
      ON "bills" ("profile_id", "paid_date")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bills_profile_paid_date"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_bills_profile_due_status"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contacts_profile_favorite"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_contacts_owner_category_favorite"`);

    await queryRunner.query(`
      ALTER TABLE "bills"
      DROP COLUMN IF EXISTS "paid_date"
    `);

    await queryRunner.query(`
      ALTER TABLE "contacts"
      DROP COLUMN IF EXISTS "is_favorite",
      DROP COLUMN IF EXISTS "zip",
      DROP COLUMN IF EXISTS "state",
      DROP COLUMN IF EXISTS "city",
      DROP COLUMN IF EXISTS "phone_alt",
      DROP COLUMN IF EXISTS "title",
      DROP COLUMN IF EXISTS "organization",
      DROP COLUMN IF EXISTS "last_name",
      DROP COLUMN IF EXISTS "first_name",
      DROP COLUMN IF EXISTS "category",
      DROP COLUMN IF EXISTS "owner_id"
    `);
  }
}
