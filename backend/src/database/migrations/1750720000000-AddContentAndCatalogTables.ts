import { MigrationInterface, QueryRunner } from 'typeorm';
import { MEDICATION_FREQUENCIES } from '../../modules/medication-schedule/medication-frequency.catalog';
import { PREVENTIVE_CARE_RULES } from '../../modules/preventive-care/preventive-care.rules';
import {
  CAREGIVER_GUIDE_CHECKLIST_CATEGORIES,
  CAREGIVER_GUIDE_RESOURCES,
} from '../../modules/caregiver-guide/caregiver-guide.content';

/**
 * Declarative eligibility for the seeded screening rules.
 *
 * `preventive-care.rules.ts` expressed these as predicates. Every one reduces to an age band
 * plus an optional sex, which is what this table stores.
 *
 * One note on `cholesterol`: the original predicate was
 * `(sex === MALE && age >= 35) || (sex !== MALE && age >= 45) || age >= 35`. The trailing
 * clause makes the two sex-specific branches unreachable, so the rule has always fired from
 * 35 for everyone. Seeded to match the behaviour that has been shipping, not the apparent
 * intent — changing a screening age is a clinical decision, not a migration's to make.
 */
const RULE_ELIGIBILITY: Record<string, { minAge: number; maxAge: number | null; sex: 'male' | 'female' | null }> = {
  annual_physical: { minAge: 18, maxAge: null, sex: null },
  dental_cleaning: { minAge: 18, maxAge: null, sex: null },
  vision_exam: { minAge: 18, maxAge: null, sex: null },
  blood_pressure: { minAge: 18, maxAge: null, sex: null },
  cholesterol: { minAge: 35, maxAge: null, sex: null },
  diabetes_screening: { minAge: 35, maxAge: 70, sex: null },
  colorectal_cancer: { minAge: 45, maxAge: 75, sex: null },
  mammogram: { minAge: 40, maxAge: 74, sex: 'female' },
  cervical_cancer: { minAge: 21, maxAge: 65, sex: 'female' },
  bone_density: { minAge: 65, maxAge: null, sex: 'female' },
  lung_cancer: { minAge: 50, maxAge: 80, sex: null },
  aaa_screening: { minAge: 65, maxAge: 75, sex: 'male' },
  prostate_discussion: { minAge: 55, maxAge: 69, sex: 'male' },
  flu_vaccine: { minAge: 18, maxAge: null, sex: null },
  covid_vaccine: { minAge: 18, maxAge: null, sex: null },
  tdap_booster: { minAge: 18, maxAge: null, sex: null },
  shingles_vaccine: { minAge: 50, maxAge: null, sex: null },
  pneumococcal_vaccine: { minAge: 65, maxAge: null, sex: null },
  depression_screening: { minAge: 18, maxAge: null, sex: null },
  hearing_test: { minAge: 50, maxAge: null, sex: null },
};

export class AddContentAndCatalogTables1750720000000 implements MigrationInterface {
  name = 'AddContentAndCatalogTables1750720000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "content_blocks" (
        "slug" varchar(120) PRIMARY KEY,
        "title" varchar(200) NOT NULL,
        "body" text NOT NULL DEFAULT '',
        "draft_body" text NOT NULL DEFAULT '',
        "status" varchar(20) NOT NULL DEFAULT 'draft',
        "published_at" timestamptz,
        "updated_by_admin_id" uuid,
        "updated_by_email" varchar(255),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medication_frequencies" (
        "key" varchar(60) PRIMARY KEY,
        "label" varchar(120) NOT NULL,
        "times" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "interval_unit" varchar(10),
        "interval_count" integer,
        "max_schedule_days" integer,
        "schedulable" boolean NOT NULL DEFAULT true,
        "aliases" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "preventive_care_rules" (
        "id" varchar(80) PRIMARY KEY,
        "name" varchar(160) NOT NULL,
        "description" text NOT NULL,
        "source" varchar(20) NOT NULL,
        "frequency_months" integer NOT NULL,
        "min_age" integer NOT NULL DEFAULT 0,
        "max_age" integer,
        "sex" varchar(10),
        "priority" varchar(20) NOT NULL DEFAULT 'recommended',
        "is_active" boolean NOT NULL DEFAULT true,
        "sort_order" integer NOT NULL DEFAULT 0,
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "guide_documents" (
        "key" varchar(60) PRIMARY KEY,
        "content" jsonb NOT NULL,
        "updated_by_admin_id" uuid,
        "updated_by_email" varchar(255),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // content_blocks is intentionally not seeded: an absent row means "render the copy
    // shipped in the component", so an unseeded environment still shows a complete site.

    let order = 0;
    for (const frequency of MEDICATION_FREQUENCIES) {
      order += 1;
      await queryRunner.query(
        `INSERT INTO "medication_frequencies"
           ("key", "label", "times", "interval_unit", "interval_count", "max_schedule_days",
            "schedulable", "aliases", "sort_order")
         VALUES ($1, $2, $3::jsonb, $4, $5, $6, $7, $8::jsonb, $9)
         ON CONFLICT ("key") DO NOTHING`,
        [
          frequency.key,
          frequency.label,
          JSON.stringify(frequency.times ?? []),
          frequency.intervalUnit,
          frequency.intervalCount,
          frequency.maxScheduleDays,
          frequency.schedulable,
          JSON.stringify(frequency.aliases ?? []),
          order,
        ],
      );
    }

    let ruleOrder = 0;
    for (const rule of PREVENTIVE_CARE_RULES) {
      ruleOrder += 1;
      const eligibility = RULE_ELIGIBILITY[rule.id] ?? { minAge: 18, maxAge: null, sex: null };

      await queryRunner.query(
        `INSERT INTO "preventive_care_rules"
           ("id", "name", "description", "source", "frequency_months",
            "min_age", "max_age", "sex", "priority", "sort_order")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT ("id") DO NOTHING`,
        [
          rule.id,
          rule.name,
          rule.description,
          rule.source,
          rule.frequencyMonths,
          eligibility.minAge,
          eligibility.maxAge,
          eligibility.sex,
          rule.priority,
          ruleOrder,
        ],
      );
    }

    for (const [key, content] of [
      ['checklist', CAREGIVER_GUIDE_CHECKLIST_CATEGORIES],
      ['resources', CAREGIVER_GUIDE_RESOURCES],
    ] as const) {
      await queryRunner.query(
        `INSERT INTO "guide_documents" ("key", "content") VALUES ($1, $2::jsonb)
         ON CONFLICT ("key") DO NOTHING`,
        [key, JSON.stringify(content)],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "guide_documents"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "preventive_care_rules"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medication_frequencies"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "content_blocks"`);
  }
}
