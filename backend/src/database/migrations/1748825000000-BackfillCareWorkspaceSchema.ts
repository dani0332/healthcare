import { MigrationInterface, QueryRunner } from 'typeorm';

type EnumDefinition = {
  name: string;
  values: string[];
};

const REQUIRED_ENUMS: EnumDefinition[] = [
  { name: 'care_profiles_relationship_enum', values: ['parent', 'spouse', 'sibling', 'child', 'friend', 'other', 'self'] },
  { name: 'care_profiles_gender_enum', values: ['male', 'female', 'non-binary', 'prefer_not_to_say'] },
  { name: 'care_profiles_blood_type_enum', values: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] },
  { name: 'care_profiles_care_situation_enum', values: ['independent', 'family', 'professional', 'facility'] },
  { name: 'subscriptions_plan_enum', values: ['essential', 'solo', 'duo', 'family'] },
  { name: 'subscriptions_status_enum', values: ['active', 'trialing', 'past_due', 'canceled', 'unpaid'] },
  { name: 'vitals_vital_type_enum', values: ['blood_pressure', 'blood_sugar', 'weight', 'oxygen', 'temperature', 'heart_rate', 'other'] },
  { name: 'vitals_blood_sugar_unit_enum', values: ['mg/dL', 'mmol/L'] },
  { name: 'vitals_blood_sugar_context_enum', values: ['fasting', 'post_meal', 'random'] },
];

function escapeEnumValue(value: string) {
  return value.replace(/'/g, "''");
}

export class BackfillCareWorkspaceSchema1748825000000 implements MigrationInterface {
  name = 'BackfillCareWorkspaceSchema1748825000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

    for (const definition of REQUIRED_ENUMS) {
      const values = definition.values.map((value) => `'${escapeEnumValue(value)}'`).join(', ');
      await queryRunner.query(
        `DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = '${definition.name}') THEN
            CREATE TYPE "${definition.name}" AS ENUM (${values});
          END IF;
        END $$;`,
      );
    }

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "care_profiles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "owner_id" uuid NOT NULL,
        "full_name" varchar(200) NOT NULL,
        "is_self" boolean NOT NULL DEFAULT false,
        "relationship" "care_profiles_relationship_enum" NOT NULL DEFAULT 'other',
        "gender" "care_profiles_gender_enum" NOT NULL DEFAULT 'prefer_not_to_say',
        "date_of_birth" date,
        "blood_type" "care_profiles_blood_type_enum" NOT NULL DEFAULT 'unknown',
        "medical_conditions" text[] NOT NULL DEFAULT '{}'::text[],
        "allergies" text[] NOT NULL DEFAULT '{}'::text[],
        "notes" text,
        "zip_code" varchar(20),
        "care_situation" "care_profiles_care_situation_enum" NOT NULL DEFAULT 'family',
        "emergency_contact_name" varchar(200),
        "emergency_contact_phone" varchar(50),
        "emergency_contact_relationship" varchar(100),
        "primary_care_doctor" varchar(200),
        "primary_care_doctor_phone" varchar(50),
        "insurance_provider" varchar(200),
        "insurance_policy_number" varchar(100),
        "pinned_notes" text,
        "photo_key" varchar(500),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_care_profiles_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_care_profiles_owner_id_users_id" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "subscriptions" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "stripe_customer_id" varchar(255),
        "stripe_subscription_id" varchar(255),
        "stripe_price_id" varchar(255),
        "plan" "subscriptions_plan_enum" NOT NULL DEFAULT 'essential',
        "status" "subscriptions_status_enum" NOT NULL,
        "trial_ends_at" timestamptz,
        "current_period_start" timestamptz,
        "current_period_end" timestamptz,
        "cancel_at_period_end" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_subscriptions_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_subscriptions_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_subscriptions_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medications" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "name" varchar(200) NOT NULL,
        "dosage" varchar(100),
        "frequency" varchar(100),
        "prescribing_doctor" varchar(200),
        "pharmacy" varchar(200),
        "refill_date" date,
        "refills_remaining" integer,
        "uses" text,
        "side_effects" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "needs_review" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_medications_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_medications_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "medication_doses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "medication_id" uuid NOT NULL,
        "profile_id" uuid NOT NULL,
        "scheduled_date" date NOT NULL,
        "taken" boolean NOT NULL DEFAULT false,
        "skipped" boolean NOT NULL DEFAULT false,
        "skip_reason" varchar(500),
        "notes" text,
        "taken_at" timestamptz,
        "logged_by" uuid,
        CONSTRAINT "PK_medication_doses_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_medication_doses_medication_id_scheduled_date" UNIQUE ("medication_id", "scheduled_date"),
        CONSTRAINT "FK_medication_doses_medication_id_medications_id" FOREIGN KEY ("medication_id") REFERENCES "medications"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_medication_doses_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_medication_doses_logged_by_users_id" FOREIGN KEY ("logged_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "vitals" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "vital_type" "vitals_vital_type_enum" NOT NULL,
        "measured_at" timestamptz NOT NULL,
        "systolic" integer,
        "diastolic" integer,
        "heart_rate" integer,
        "blood_sugar_value" numeric(6,2),
        "blood_sugar_unit" "vitals_blood_sugar_unit_enum",
        "blood_sugar_context" "vitals_blood_sugar_context_enum",
        "weight_value" numeric(8,2),
        "weight_unit" varchar(20),
        "temperature_value" numeric(5,2),
        "temperature_unit" varchar(10),
        "oxygen_saturation" integer,
        "notes" text,
        "logged_by" uuid,
        "logged_by_name" varchar(200),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_vitals_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_vitals_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_vitals_logged_by_users_id" FOREIGN KEY ("logged_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "audit_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid,
        "user_email" varchar(255),
        "action" varchar(100) NOT NULL,
        "resource_type" varchar(100) NOT NULL,
        "resource_id" uuid,
        "profile_id" uuid,
        "ip_address" varchar(45),
        "user_agent" text,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_audit_logs_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_audit_logs_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_vitals_profile_type_time" ON "vitals" ("profile_id", "vital_type", "measured_at" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_vitals_profile_type_time"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "vitals"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medication_doses"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "medications"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "subscriptions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "care_profiles"`);

    for (const definition of [...REQUIRED_ENUMS].reverse()) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${definition.name}"`);
    }
  }
}
