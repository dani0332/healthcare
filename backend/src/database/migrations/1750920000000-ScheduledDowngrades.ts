import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Everything a downgrade needs so that nothing has to be destroyed to fit a smaller plan.
 *
 * The first version of this feature refused the downgrade until the customer deleted care
 * profiles. That is a terrible trade to put in front of somebody: the cheaper plan costs
 * them a parent's entire record, permanently, and a mis-click is unrecoverable. It also
 * made downgrading more destructive than cancelling, which leaves everything intact.
 *
 * So instead:
 *
 * - **`care_profiles.archived_at`** — a profile over the limit is archived, not deleted. It
 *   stays readable and exportable and comes straight back on an upgrade. Distinct from
 *   `deleted_at`, which still means what it always did: the person asked for this gone.
 * - **`subscriptions.pending_plan*`** — the downgrade itself, agreed now and applied at the
 *   end of the period already paid for, together with the choices the owner made about what
 *   stays active. The selection has to be stored: it is made days or weeks before it is
 *   applied, and asking again at 3am on renewal day is not an option.
 * - **`subscriptions.stripe_schedule_id`** — Stripe's subscription schedule holding the
 *   price change. Without it the change is either immediate (and prorated, which the client
 *   explicitly does not want) or invisible to Stripe.
 *
 * **No DDL for the paused member status.** `care_circle_members.status` is a `varchar(20)`
 * rather than a Postgres enum, so `'paused'` needs nothing here — it is a new value of an
 * existing type, enforced by `CircleMemberStatus` in the application. Worth stating,
 * because the obvious assumption is the opposite and an `ALTER TYPE` against a type that
 * does not exist fails the whole migration.
 */
export class ScheduledDowngrades1750920000000 implements MigrationInterface {
  name = 'ScheduledDowngrades1750920000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "care_profiles" ADD COLUMN IF NOT EXISTS "archived_at" TIMESTAMP WITH TIME ZONE`);
    // Every profile list filters on this, per owner.
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_care_profiles_owner_id_archived_at" ON "care_profiles" ("owner_id", "archived_at")`,
    );

    /*
      `pending_plan` has to be exactly the type `plan` already is.

      Naming the enum directly would mean hardcoding a name TypeORM derived, and getting it
      wrong fails at migration time against a database nobody can see until deploy. Reading
      it off the existing column is both shorter and correct whatever it turns out to be.
    */
    await queryRunner.query(`
      DO $$
      DECLARE plan_type text;
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name = 'subscriptions' AND column_name = 'pending_plan'
        ) THEN
          SELECT atttypid::regtype::text INTO plan_type
          FROM pg_attribute
          WHERE attrelid = 'subscriptions'::regclass AND attname = 'plan' AND attnum > 0;

          EXECUTE format('ALTER TABLE "subscriptions" ADD COLUMN "pending_plan" %s', plan_type);
        END IF;
      END
      $$;
    `);

    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "pending_plan_effective_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "pending_plan_selection" JSONB NOT NULL DEFAULT '{}'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "stripe_schedule_id" CHARACTER VARYING(255)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "stripe_schedule_id"`);
    await queryRunner.query(`ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "pending_plan_selection"`);
    await queryRunner.query(`ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "pending_plan_effective_at"`);
    await queryRunner.query(`ALTER TABLE "subscriptions" DROP COLUMN IF EXISTS "pending_plan"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_care_profiles_owner_id_archived_at"`);
    await queryRunner.query(`ALTER TABLE "care_profiles" DROP COLUMN IF EXISTS "archived_at"`);

    /*
      Members already paused are deliberately left as they are.

      Rolling back cannot un-know that somebody is over a plan's allowance, and every other
      status would be a lie about them: `inactive` says they were removed, `active` hands
      back access the plan does not include. The value is only meaningful to the
      application, so a row carrying it does no harm to an older build — it simply will not
      match any status that build knows how to grant access for, which is the safe way for
      it to be wrong.
    */
  }
}
