import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Waitlist triage fields, the `waitlist.write` permission, and the customer-access flags.
 *
 * The flag rows are only written where an operator had already overridden the flag this one
 * replaces. A flag with no row falls back to its code default (`defaultEnabled`), which is
 * what every environment that never touched `waitlist_mode` should keep getting — seeding
 * rows for all three would freeze today's defaults into the database forever.
 */
export class AddWaitlistManagementAndCustomerAccess1750730000000 implements MigrationInterface {
  name = 'AddWaitlistManagementAndCustomerAccess1750730000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // --- Waitlist triage columns -------------------------------------------
    await queryRunner.query(`
      ALTER TABLE "waitlist"
        ADD COLUMN IF NOT EXISTS "status" varchar(20) NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS "notes" varchar(1000),
        ADD COLUMN IF NOT EXISTS "invited_at" timestamptz,
        ADD COLUMN IF NOT EXISTS "status_updated_by_email" varchar(255)
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CHK_waitlist_status') THEN
          ALTER TABLE "waitlist"
            ADD CONSTRAINT "CHK_waitlist_status"
            CHECK ("status" IN ('pending', 'invited', 'converted', 'declined'));
        END IF;
      END $$;
    `);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_waitlist_status" ON "waitlist" ("status")`);

    // --- waitlist.write --------------------------------------------------
    // Granted to every role that already holds waitlist.read, which is Super Admin and
    // Operations Admin. Matching on the existing grant rather than naming slugs keeps a
    // hand-built role that was given waitlist.read working the way its author intended.
    await queryRunner.query(`
      INSERT INTO "admin_role_permissions" ("role_id", "permission_key")
      SELECT DISTINCT "role_id", 'waitlist.write'
      FROM "admin_role_permissions"
      WHERE "permission_key" = 'waitlist.read'
      ON CONFLICT ON CONSTRAINT "uq_admin_role_permissions_role_key" DO NOTHING
    `);

    // --- Customer access flags -------------------------------------------
    //
    // The three flags default to *open* in code, which is right for development and staging
    // and wrong for production today: production ships with the Sign in and Get started
    // links commented out of the header, and the client wants it to stay that way until
    // launch. Relying on the code default would quietly re-open public sign-in the moment
    // this migration ran.
    //
    // So the open defaults are kept only where the environment says so *explicitly*.
    // Anything else — production, or an environment whose `APP_ENVIRONMENT` is missing or
    // unrecognised — gets closed rows.
    //
    // The asymmetry is deliberate. Getting it wrong in the open direction means the public
    // can sign up to an unlaunched product and nobody finds out by looking; getting it wrong
    // in the closed direction means a developer flips a switch in the admin console once.
    // Only one of those is worth defaulting to.
    const appEnvironment = (process.env.APP_ENVIRONMENT ?? '').trim().toLowerCase();
    const opensByDefault = appEnvironment === 'development' || appEnvironment === 'staging';

    if (opensByDefault) {
      console.log(`[migration] APP_ENVIRONMENT="${appEnvironment}": leaving customer sign-in and registration open.`);
    } else {
      console.log(
        `[migration] APP_ENVIRONMENT="${appEnvironment || '(not set)'}": seeding customer sign-in and registration as ` +
          'CLOSED (pre-launch). Change this at /admin/dashboard/feature-flags, not by editing the database.',
      );

      await queryRunner.query(`
        INSERT INTO "feature_flags" ("key", "enabled", "updated_by_email")
        VALUES
          ('customer_sign_in', false, 'migration:pre-launch'),
          ('customer_registration', false, 'migration:pre-launch'),
          ('customer_waitlist', true, 'migration:pre-launch')
        ON CONFLICT ("key") DO NOTHING
      `);
    }

    // `waitlist_mode` was never enforced anywhere, so an override on it only ever expressed
    // intent. Carry that intent across: waitlist mode on meant "closed to customers".
    await queryRunner.query(`
      INSERT INTO "feature_flags" ("key", "enabled")
      SELECT unnest(ARRAY['customer_sign_in', 'customer_registration']), NOT "enabled"
      FROM "feature_flags"
      WHERE "key" = 'waitlist_mode'
      ON CONFLICT ("key") DO NOTHING
    `);

    await queryRunner.query(`DELETE FROM "feature_flags" WHERE "key" = 'waitlist_mode'`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "feature_flags" ("key", "enabled")
      SELECT 'waitlist_mode', NOT "enabled"
      FROM "feature_flags"
      WHERE "key" = 'customer_registration'
      ON CONFLICT ("key") DO NOTHING
    `);
    await queryRunner.query(
      `DELETE FROM "feature_flags" WHERE "key" IN ('customer_sign_in', 'customer_registration', 'customer_waitlist')`,
    );

    await queryRunner.query(`DELETE FROM "admin_role_permissions" WHERE "permission_key" = 'waitlist.write'`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_waitlist_status"`);
    await queryRunner.query(`ALTER TABLE "waitlist" DROP CONSTRAINT IF EXISTS "CHK_waitlist_status"`);
    await queryRunner.query(`
      ALTER TABLE "waitlist"
        DROP COLUMN IF EXISTS "status_updated_by_email",
        DROP COLUMN IF EXISTS "invited_at",
        DROP COLUMN IF EXISTS "notes",
        DROP COLUMN IF EXISTS "status"
    `);
  }
}
