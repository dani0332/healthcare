import { MigrationInterface, QueryRunner } from 'typeorm';

const MB = 1024 * 1024;
const GB = 1024 * MB;

/**
 * Plan limits, seeded to match what the pricing page has been promising all along.
 *
 * Until now these existed only as marketing strings in `subscription-plans.ts` ("Up to 5 care
 * circle members"), which nothing could read and nothing enforced. These numbers are the
 * same claims, made machine-readable. `null` means unlimited; `0` would mean none.
 */
const PLAN_SEED = [
  {
    key: 'essential',
    name: 'Essential',
    tagline: 'For individuals getting started',
    monthlyPrice: 0,
    annualPrice: 0,
    annualTotal: 0,
    highlighted: false,
    badge: null,
    sortOrder: 1,
    features: [
      '1 care profile',
      '2 care circle members',
      'Up to 3 medications',
      '5 upcoming appointments',
      '30-day vitals history',
      '100MB storage',
      'Basic LunaTag™',
      'Daily check-ins and symptom journal',
    ],
    limits: {
      maxProfiles: 1,
      maxCircleMembersPerProfile: 2,
      maxMedicationsPerProfile: 3,
      maxUpcomingAppointments: 5,
      vitalsHistoryDays: 30,
      storageBytes: 100 * MB,
      aiMonthlyMessages: 0,
    },
  },
  {
    key: 'solo',
    name: 'Solo',
    tagline: 'Less than a monthly prescription copay',
    monthlyPrice: 9.99,
    annualPrice: 7.99,
    annualTotal: 95.88,
    highlighted: false,
    badge: null,
    sortOrder: 2,
    features: [
      '1 care profile',
      'Up to 5 care circle members',
      'Unlimited medications with FDA autocomplete',
      'Drug interaction checker',
      'Full appointment and vitals history',
      'Adherence tracking',
      'Preventive care tracking',
      '2GB storage with PDF export',
      'Full LunaTag™',
      'AI assistant, 50 messages per month',
    ],
    limits: {
      maxProfiles: 1,
      maxCircleMembersPerProfile: 5,
      maxMedicationsPerProfile: null,
      maxUpcomingAppointments: null,
      vitalsHistoryDays: null,
      storageBytes: 2 * GB,
      aiMonthlyMessages: 50,
    },
  },
  {
    key: 'duo',
    name: 'Duo',
    tagline: 'Per family, not per person',
    monthlyPrice: 16.99,
    annualPrice: 11.99,
    annualTotal: 143.88,
    highlighted: true,
    badge: 'Most popular',
    sortOrder: 3,
    features: [
      '2 care profiles',
      'Up to 10 care circle members',
      'Shared appointment calendar',
      'Cross-profile care coordination',
      'Tasks and care reminders',
      'Contacts management',
      '5GB shared storage',
      'LunaTag™ for both profiles',
      'AI assistant, 100 messages per month',
    ],
    limits: {
      maxProfiles: 2,
      maxCircleMembersPerProfile: 10,
      maxMedicationsPerProfile: null,
      maxUpcomingAppointments: null,
      vitalsHistoryDays: null,
      storageBytes: 5 * GB,
      aiMonthlyMessages: 100,
    },
  },
  {
    key: 'family',
    name: 'Family',
    tagline: 'Less than one hour of care coordination',
    monthlyPrice: 29.99,
    annualPrice: 19.99,
    annualTotal: 239.88,
    highlighted: false,
    badge: null,
    sortOrder: 4,
    features: [
      'Up to 6 care profiles',
      'Unlimited care circle members',
      'Role-based access controls',
      'Advanced analytics and trends',
      'Printable care reports',
      'Audit logs',
      '10GB shared storage',
      'AI assistant, 200 messages per month',
      'Priority support and early access',
    ],
    limits: {
      maxProfiles: 6,
      maxCircleMembersPerProfile: null,
      maxMedicationsPerProfile: null,
      maxUpcomingAppointments: null,
      vitalsHistoryDays: null,
      storageBytes: 10 * GB,
      aiMonthlyMessages: 200,
    },
  },
];

export class AddPlatformConfigAndPlanLimits1750710000000 implements MigrationInterface {
  name = 'AddPlatformConfigAndPlanLimits1750710000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "platform_settings" (
        "key" varchar(120) PRIMARY KEY,
        "value" jsonb NOT NULL,
        "updated_by_admin_id" uuid,
        "updated_by_email" varchar(255),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "feature_flags" (
        "key" varchar(120) PRIMARY KEY,
        "enabled" boolean NOT NULL,
        "updated_by_admin_id" uuid,
        "updated_by_email" varchar(255),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Neither table is seeded: an absent row means "use the code default", which keeps a new
    // environment working with no data and makes "reset to default" a DELETE.

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscription_plans" (
        "key" "users_plan_enum" PRIMARY KEY,
        "name" varchar(80) NOT NULL,
        "tagline" varchar(200) NOT NULL,
        "monthly_price" numeric(10,2) NOT NULL DEFAULT 0,
        "annual_price" numeric(10,2) NOT NULL DEFAULT 0,
        "annual_total" numeric(10,2) NOT NULL DEFAULT 0,
        "highlighted" boolean NOT NULL DEFAULT false,
        "badge" varchar(60),
        "features" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "limits" jsonb NOT NULL,
        "is_public" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "updated_by_admin_id" uuid,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    for (const plan of PLAN_SEED) {
      await queryRunner.query(
        `INSERT INTO "subscription_plans"
           ("key", "name", "tagline", "monthly_price", "annual_price", "annual_total",
            "highlighted", "badge", "features", "limits", "sort_order")
         VALUES ($1::"users_plan_enum", $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11)
         ON CONFLICT ("key") DO NOTHING`,
        [
          plan.key,
          plan.name,
          plan.tagline,
          plan.monthlyPrice,
          plan.annualPrice,
          plan.annualTotal,
          plan.highlighted,
          plan.badge,
          JSON.stringify(plan.features),
          JSON.stringify(plan.limits),
          plan.sortOrder,
        ],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "subscription_plans"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "feature_flags"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "platform_settings"`);
  }
}
