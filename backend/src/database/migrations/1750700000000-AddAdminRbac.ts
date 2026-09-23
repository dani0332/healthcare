import { MigrationInterface, QueryRunner } from 'typeorm';
import { ADMIN_ROLE_PRESETS, SUPER_ADMIN_ROLE_SLUG } from '../../modules/admin-access/admin-permissions';

/**
 * Introduces the admin identity and RBAC tables.
 *
 * Existing `users.is_admin = true` accounts are copied into `admin_users` and granted the
 * Super Admin role, so nobody loses console access on deploy. Their password hash comes
 * across (same bcrypt settings), but `must_change_password` is set: the credential now
 * unlocks a different, more powerful surface, so it should be rotated on first use.
 *
 * `users.is_admin` is deliberately **left in place** by this migration. Dropping it in the
 * same deploy that introduces the new tables would make rollback lossy. A follow-up
 * migration removes it once the admin console has been verified in production.
 */
export class AddAdminRbac1750700000000 implements MigrationInterface {
  name = 'AddAdminRbac1750700000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "pgcrypto"`);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_users" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "full_name" varchar(150) NOT NULL,
        "is_active" boolean NOT NULL DEFAULT true,
        "mfa_enabled" boolean NOT NULL DEFAULT false,
        "mfa_secret" text,
        "mfa_backup_codes_hash" jsonb,
        "must_change_password" boolean NOT NULL DEFAULT false,
        "credentials_updated_at" timestamptz NOT NULL DEFAULT now(),
        "last_login_at" timestamptz,
        "last_login_ip" varchar(45),
        "failed_login_attempts" integer NOT NULL DEFAULT 0,
        "locked_until" timestamptz,
        "created_by_admin_id" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "fk_admin_users_created_by" FOREIGN KEY ("created_by_admin_id")
          REFERENCES "admin_users" ("id") ON DELETE SET NULL
      )
    `);

    // Partial unique index rather than a plain UNIQUE: a soft-deleted admin should not block
    // the same email being used again.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "uq_admin_users_email_active"
      ON "admin_users" ("email") WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_roles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "slug" varchar(80) NOT NULL,
        "name" varchar(120) NOT NULL,
        "description" varchar(400),
        "is_system" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "uq_admin_roles_slug" UNIQUE ("slug")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_role_permissions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "role_id" uuid NOT NULL,
        "permission_key" varchar(100) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_admin_role_permissions_role" FOREIGN KEY ("role_id")
          REFERENCES "admin_roles" ("id") ON DELETE CASCADE,
        CONSTRAINT "uq_admin_role_permissions_role_key" UNIQUE ("role_id", "permission_key")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "admin_user_roles" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "admin_user_id" uuid NOT NULL,
        "role_id" uuid NOT NULL,
        "assigned_by_admin_id" uuid,
        "assigned_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "fk_admin_user_roles_admin" FOREIGN KEY ("admin_user_id")
          REFERENCES "admin_users" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_admin_user_roles_role" FOREIGN KEY ("role_id")
          REFERENCES "admin_roles" ("id") ON DELETE CASCADE,
        CONSTRAINT "fk_admin_user_roles_assigned_by" FOREIGN KEY ("assigned_by_admin_id")
          REFERENCES "admin_users" ("id") ON DELETE SET NULL,
        CONSTRAINT "uq_admin_user_roles_admin_role" UNIQUE ("admin_user_id", "role_id")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_admin_user_roles_admin" ON "admin_user_roles" ("admin_user_id")
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_admin_role_permissions_role" ON "admin_role_permissions" ("role_id")
    `);

    // Admin actors cannot be referenced by audit_logs.user_id (that FK points at `users`),
    // so they get their own column. The append-only triggers guard UPDATE/DELETE on rows,
    // not DDL, so adding a column here is safe.
    await queryRunner.query(`
      ALTER TABLE "audit_logs" ADD COLUMN IF NOT EXISTS "admin_user_id" uuid
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "idx_audit_logs_admin_user" ON "audit_logs" ("admin_user_id")
    `);

    for (const preset of ADMIN_ROLE_PRESETS) {
      await queryRunner.query(
        `INSERT INTO "admin_roles" ("slug", "name", "description", "is_system")
         VALUES ($1, $2, $3, $4)
         ON CONFLICT ("slug") DO NOTHING`,
        [preset.slug, preset.name, preset.description, preset.isSystem],
      );

      for (const permission of preset.permissions) {
        await queryRunner.query(
          `INSERT INTO "admin_role_permissions" ("role_id", "permission_key")
           SELECT "id", $2 FROM "admin_roles" WHERE "slug" = $1
           ON CONFLICT ("role_id", "permission_key") DO NOTHING`,
          [preset.slug, permission],
        );
      }
    }

    await queryRunner.query(
      `INSERT INTO "admin_users" ("email", "password_hash", "full_name", "is_active", "must_change_password", "credentials_updated_at")
       SELECT
         "email",
         "password_hash",
         COALESCE(NULLIF(TRIM("full_name"), ''), split_part("email", '@', 1)),
         true,
         true,
         now()
       FROM "users"
       WHERE "is_admin" = true AND "deleted_at" IS NULL
       ON CONFLICT DO NOTHING`,
    );

    await queryRunner.query(
      `INSERT INTO "admin_user_roles" ("admin_user_id", "role_id")
       SELECT a."id", r."id"
       FROM "admin_users" a
       CROSS JOIN "admin_roles" r
       WHERE r."slug" = $1
       ON CONFLICT ("admin_user_id", "role_id") DO NOTHING`,
      [SUPER_ADMIN_ROLE_SLUG],
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "idx_audit_logs_admin_user"`);
    await queryRunner.query(`ALTER TABLE "audit_logs" DROP COLUMN IF EXISTS "admin_user_id"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_user_roles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_role_permissions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_roles"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "uq_admin_users_email_active"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin_users"`);
  }
}
