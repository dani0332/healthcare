import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Makes admin-managed content translatable.
 *
 * `content_blocks` gains a `locale` column and its primary key becomes `(slug, locale)`, so
 * each language drafts and publishes independently. Every existing row becomes the English
 * one, which is exactly what it already was.
 *
 * Plan wording moves to a companion table rather than extra columns. Prices, limits and
 * ordering deliberately stay on the base row: Stripe charges one amount regardless of the
 * page language, so letting the Spanish page carry its own price would only ever create a
 * disagreement with the invoice.
 */
export class AddContentLocales1750750000000 implements MigrationInterface {
  name = 'AddContentLocales1750750000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- content_blocks: (slug) -> (slug, locale) --------------------------
    await queryRunner.query(`ALTER TABLE "content_blocks" ADD COLUMN IF NOT EXISTS "locale" varchar(10) NOT NULL DEFAULT 'en'`);

    // The existing primary key is named by Postgres from the table, not by us, so it is
    // looked up rather than assumed — a hardcoded constraint name would fail on any
    // environment whose table was created by a different path.
    await queryRunner.query(`
      DO $$
      DECLARE pk_name text;
      BEGIN
        SELECT conname INTO pk_name
        FROM pg_constraint
        WHERE conrelid = 'content_blocks'::regclass AND contype = 'p';

        IF pk_name IS NOT NULL THEN
          EXECUTE format('ALTER TABLE "content_blocks" DROP CONSTRAINT %I', pk_name);
        END IF;

        ALTER TABLE "content_blocks" ADD CONSTRAINT "PK_content_blocks_slug_locale" PRIMARY KEY ("slug", "locale");
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CHK_content_blocks_locale') THEN
          ALTER TABLE "content_blocks"
            ADD CONSTRAINT "CHK_content_blocks_locale" CHECK ("locale" IN ('en', 'es'));
        END IF;
      END $$;
    `);

    // The public site reads published rows for one locale at a time.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_content_blocks_locale_status"
      ON "content_blocks" ("locale", "status")
    `);

    // --- plan wording per language ----------------------------------------
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscription_plan_translations" (
        "plan_key" "users_plan_enum" NOT NULL,
        "locale" varchar(10) NOT NULL,
        "name" varchar(80) NOT NULL,
        "tagline" varchar(200) NOT NULL,
        "features" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "badge" varchar(60),
        "updated_by_admin_id" uuid,
        "updated_by_email" varchar(255),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_subscription_plan_translations" PRIMARY KEY ("plan_key", "locale"),
        CONSTRAINT "FK_subscription_plan_translations_plan" FOREIGN KEY ("plan_key")
          REFERENCES "subscription_plans" ("key") ON DELETE CASCADE,
        CONSTRAINT "CHK_subscription_plan_translations_locale" CHECK ("locale" IN ('en', 'es'))
      )
    `);

    // Seeded from the base rows so the English translation exists from the start and the
    // admin console has something to show beside the empty Spanish tab. Not seeded for
    // Spanish — an empty row would look translated when it is not.
    await queryRunner.query(`
      INSERT INTO "subscription_plan_translations" ("plan_key", "locale", "name", "tagline", "features", "badge")
      SELECT "key", 'en', "name", "tagline", COALESCE("features", '[]'::jsonb), "badge"
      FROM "subscription_plans"
      ON CONFLICT ON CONSTRAINT "PK_subscription_plan_translations" DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "subscription_plan_translations"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_content_blocks_locale_status"`);
    await queryRunner.query(`ALTER TABLE "content_blocks" DROP CONSTRAINT IF EXISTS "CHK_content_blocks_locale"`);

    // Non-English rows have to go before the key can narrow back to slug alone, or the
    // primary key would collide on any slug that had been translated.
    await queryRunner.query(`DELETE FROM "content_blocks" WHERE "locale" <> 'en'`);
    await queryRunner.query(`ALTER TABLE "content_blocks" DROP CONSTRAINT IF EXISTS "PK_content_blocks_slug_locale"`);
    await queryRunner.query(`ALTER TABLE "content_blocks" ADD CONSTRAINT "PK_content_blocks_slug" PRIMARY KEY ("slug")`);
    await queryRunner.query(`ALTER TABLE "content_blocks" DROP COLUMN IF EXISTS "locale"`);
  }
}
