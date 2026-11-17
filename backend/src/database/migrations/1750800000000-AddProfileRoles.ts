import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Per-profile roles with a module-level permission matrix.
 *
 * Access was four fixed roles mapped to two booleans — `canEdit` and `canManageCircle` —
 * so an owner could not say "this person may update appointments but only read documents,
 * and must not see billing". A role is now a row with an explicit list of permissions.
 *
 * ## Scoped to a profile, always
 *
 * Every row belongs to one profile. The built-in roles — Admin, Editor, Caregiver, Viewer —
 * live in code; a row carrying one of their slugs is that profile's override of it. There is
 * deliberately no cross-profile row: one family editing what "Editor" means must not change
 * it for every other family on the platform. The same person can therefore be an admin on
 * one relative's profile and a viewer on another, which is the whole point.
 *
 * ## What this changes for existing members
 *
 * `care_circle_members.role_id` is nullable and left null here. A member with no role row
 * resolves through their existing enum to the matching built-in role, so nobody is removed
 * from a circle and no migration of their rows is needed. Backfilling would only have been a
 * second place for the mapping to drift.
 *
 * Their access is not identical, though, and pretending otherwise would be worse than
 * saying so. The old model had one write flag: admin, editor and caregiver could all do
 * every write, and only an admin could manage the circle. The built-in roles now mean what
 * their names say — a Caregiver logs day-to-day care but no longer restructures the record
 * or touches billing, and an Editor no longer edits bills. Access only ever narrows; nobody
 * gains anything. A profile owner can widen any built-in role again from
 * Settings → Roles & permissions, which is the point of the feature.
 */
export class AddProfileRoles1750800000000 implements MigrationInterface {
  name = 'AddProfileRoles1750800000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "profile_roles" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        "slug" varchar(60) NOT NULL,
        "name" varchar(100) NOT NULL,
        "description" varchar(500),
        -- True when the slug is one of the built-in roles, so it cannot be deleted outright.
        "is_system" boolean NOT NULL DEFAULT false,
        -- Keys from the code-owned vocabulary. An unknown one grants nothing.
        "permissions" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_profile_roles_profile_slug" UNIQUE ("profile_id", "slug")
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_profile_roles_profile" ON "profile_roles" ("profile_id")
    `);

    await queryRunner.query(`
      ALTER TABLE "care_circle_members"
        ADD COLUMN IF NOT EXISTS "role_id" uuid REFERENCES "profile_roles"("id") ON DELETE SET NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_care_circle_members_role" ON "care_circle_members" ("role_id")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_care_circle_members_role"`);
    await queryRunner.query(`ALTER TABLE "care_circle_members" DROP COLUMN IF EXISTS "role_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_profile_roles_profile"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "profile_roles"`);
  }
}
