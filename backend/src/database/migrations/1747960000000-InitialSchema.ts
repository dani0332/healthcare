import { MigrationInterface, QueryRunner } from 'typeorm';

type EnumDefinition = {
  name: string;
  values: string[];
};

const ENUMS: EnumDefinition[] = [
  { name: 'users_plan_enum', values: ['essential', 'solo', 'duo', 'family'] },
  { name: 'user_preferences_mode_enum', values: ['self', 'caregiver'] },
  { name: 'care_profiles_relationship_enum', values: ['parent', 'spouse', 'sibling', 'child', 'friend', 'other', 'self'] },
  { name: 'care_profiles_gender_enum', values: ['male', 'female', 'non-binary', 'prefer_not_to_say'] },
  { name: 'care_profiles_blood_type_enum', values: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'] },
  { name: 'care_profiles_care_situation_enum', values: ['independent', 'family', 'professional', 'facility'] },
  { name: 'user_security_tokens_purpose_enum', values: ['email_verification', 'login_verification', 'password_reset', 'mfa_recovery'] },
  { name: 'vitals_vital_type_enum', values: ['blood_pressure', 'blood_sugar', 'weight', 'oxygen', 'temperature', 'heart_rate', 'other'] },
  { name: 'vitals_blood_sugar_unit_enum', values: ['mg/dL', 'mmol/L'] },
  { name: 'vitals_blood_sugar_context_enum', values: ['fasting', 'post_meal', 'random'] },
  { name: 'documents_category_enum', values: ['general', 'insurance', 'prescription', 'legal', 'medical-record', 'glasses-rx', 'other'] },
  { name: 'daily_checkins_appetite_enum', values: ['poor', 'fair', 'good', 'excellent'] },
  { name: 'daily_checkins_sleep_quality_enum', values: ['poor', 'fair', 'good', 'excellent'] },
  { name: 'daily_checkins_mood_enum', values: ['sad', 'neutral', 'content', 'happy'] },
  { name: 'bills_category_enum', values: ['insurance', 'prescription', 'utility', 'medical', 'subscription', 'other'] },
  { name: 'bills_recurrence_enum', values: ['weekly', 'monthly', 'quarterly', 'annually'] },
  { name: 'bills_status_enum', values: ['due', 'paid', 'overdue'] },
  { name: 'care_circle_members_role_enum', values: ['admin', 'editor', 'caregiver', 'viewer'] },
  { name: 'todos_priority_enum', values: ['low', 'medium', 'high', 'urgent'] },
  { name: 'todos_status_enum', values: ['pending', 'in_progress', 'done'] },
  { name: 'well_wishes_status_enum', values: ['pending', 'approved', 'rejected'] },
  { name: 'subscriptions_plan_enum', values: ['essential', 'solo', 'duo', 'family'] },
  { name: 'subscriptions_status_enum', values: ['active', 'trialing', 'past_due', 'canceled', 'unpaid'] },
];

function escapeEnumValue(value: string) {
  return value.replace(/'/g, "''");
}

export class InitialSchema1747960000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

    for (const definition of ENUMS) {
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
      CREATE TABLE IF NOT EXISTS "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" varchar(255) NOT NULL,
        "password_hash" varchar(255) NOT NULL,
        "full_name" varchar(100),
        "email_verified" boolean NOT NULL DEFAULT false,
        "email_verified_at" timestamptz,
        "mfa_enabled" boolean NOT NULL DEFAULT false,
        "mfa_secret" text,
        "mfa_backup_codes_hash" jsonb,
        "plan" "users_plan_enum" NOT NULL DEFAULT 'essential',
        "stripe_customer_id" varchar(255),
        "stripe_subscription_id" varchar(255),
        "is_admin" boolean NOT NULL DEFAULT false,
        "last_login_at" timestamptz,
        "login_ip" varchar(45),
        "credentials_updated_at" timestamptz NOT NULL DEFAULT now(),
        "deletion_requested_at" timestamptz,
        "deletion_due_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_users_email" UNIQUE ("email")
      )
    `);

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
      CREATE TABLE IF NOT EXISTS "user_preferences" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "mode" "user_preferences_mode_enum" NOT NULL DEFAULT 'caregiver',
        "notification_settings" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "onboarding_completed" boolean NOT NULL DEFAULT false,
        "onboarding_checklist_dismissed" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_preferences_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_user_preferences_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_user_preferences_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_guide_progress" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "current_step" varchar(100) NOT NULL DEFAULT 'welcome',
        "completed_steps" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "last_route" varchar(255),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_guide_progress_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_user_guide_progress_user_id" UNIQUE ("user_id"),
        CONSTRAINT "FK_user_guide_progress_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "terms_acceptances" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "terms_version" varchar(50) NOT NULL,
        "accepted_at" timestamptz NOT NULL DEFAULT now(),
        "ip_address" varchar(45),
        CONSTRAINT "PK_terms_acceptances_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_terms_acceptances_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "user_security_tokens" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL,
        "purpose" "user_security_tokens_purpose_enum" NOT NULL,
        "token_hash" varchar(128) NOT NULL,
        "expires_at" timestamptz NOT NULL,
        "consumed_at" timestamptz,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_user_security_tokens_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_user_security_tokens_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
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
        "prescription_number" varchar(120),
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
        "notes" text,
        "logged_by" uuid,
        "logged_by_name" varchar(200),
        CONSTRAINT "PK_vitals_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_vitals_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_vitals_logged_by_users_id" FOREIGN KEY ("logged_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "appointments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "title" varchar(300) NOT NULL,
        "doctor_name" varchar(200),
        "specialty" varchar(100),
        "location" varchar(300),
        "appointment_date" timestamptz NOT NULL,
        "notes" text,
        "reminder_sent" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_appointments_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_appointments_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "documents" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "name" varchar(300) NOT NULL,
        "description" text,
        "category" "documents_category_enum" NOT NULL DEFAULT 'other',
        "s3_key" varchar(1000) NOT NULL,
        "s3_bucket" varchar(200) NOT NULL,
        "file_size_bytes" bigint,
        "mime_type" varchar(100),
        "uploaded_by" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_documents_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_documents_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_documents_uploaded_by_users_id" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "notes" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "parent_id" uuid,
        "depth" integer NOT NULL DEFAULT 0,
        "is_pinned" boolean NOT NULL DEFAULT false,
        "is_deleted" boolean NOT NULL DEFAULT false,
        "author_id" uuid NOT NULL,
        "author_name" varchar(200) NOT NULL,
        "author_role" varchar(50) NOT NULL,
        "content" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_notes_id" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_CARE_FEED_NOTE_CONTENT_LENGTH" CHECK (char_length("content") <= 1000),
        CONSTRAINT "FK_notes_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_notes_parent_id_notes_id" FOREIGN KEY ("parent_id") REFERENCES "notes"("id") ON DELETE SET NULL,
        CONSTRAINT "FK_notes_author_id_users_id" FOREIGN KEY ("author_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "daily_checkins" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "checkin_date" date NOT NULL,
        "feeling_score" smallint,
        "medications_taken" boolean,
        "appetite" "daily_checkins_appetite_enum",
        "sleep_quality" "daily_checkins_sleep_quality_enum",
        "mood" "daily_checkins_mood_enum",
        "notes" text,
        "logged_by" uuid,
        "logged_by_name" varchar(200),
        CONSTRAINT "PK_daily_checkins_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_daily_checkins_profile_id_checkin_date" UNIQUE ("profile_id", "checkin_date"),
        CONSTRAINT "FK_daily_checkins_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_daily_checkins_logged_by_users_id" FOREIGN KEY ("logged_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "symptom_journal" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "symptom" varchar(300) NOT NULL,
        "severity" smallint,
        "duration" varchar(100),
        "notes" text,
        "occurred_at" timestamptz NOT NULL,
        "photo_key" varchar(1000),
        "logged_by" uuid,
        "logged_by_name" varchar(200),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_symptom_journal_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_symptom_journal_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_symptom_journal_logged_by_users_id" FOREIGN KEY ("logged_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "bills" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "name" varchar(300) NOT NULL,
        "category" "bills_category_enum" NOT NULL DEFAULT 'other',
        "amount" numeric(10,2),
        "due_date" date NOT NULL,
        "is_recurring" boolean NOT NULL DEFAULT false,
        "recurrence" "bills_recurrence_enum",
        "status" "bills_status_enum" NOT NULL DEFAULT 'due',
        "notes" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_bills_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_bills_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "care_circle_members" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "user_id" uuid,
        "email" varchar(255) NOT NULL,
        "full_name" varchar(200) NOT NULL,
        "role" "care_circle_members_role_enum" NOT NULL,
        "invite_token" varchar(500),
        "invite_expires_at" timestamptz,
        "invite_accepted_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_care_circle_members_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_care_circle_members_invite_token" UNIQUE ("invite_token"),
        CONSTRAINT "FK_care_circle_members_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_care_circle_members_user_id_users_id" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "contacts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "name" varchar(200) NOT NULL,
        "relationship" varchar(100),
        "phone" varchar(50),
        "email" varchar(255),
        "address" text,
        "notes" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_contacts_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_contacts_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "todos" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "title" varchar(300) NOT NULL,
        "description" text,
        "priority" "todos_priority_enum" NOT NULL DEFAULT 'medium',
        "status" "todos_status_enum" NOT NULL DEFAULT 'pending',
        "assigned_to_email" varchar(255),
        "assigned_to_name" varchar(200),
        "due_date" date,
        "notify_on_complete" boolean NOT NULL DEFAULT false,
        "created_by" uuid,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_todos_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_todos_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_todos_created_by_users_id" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "preventive_care" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "care_type" varchar(200) NOT NULL,
        "last_completed_date" date,
        "recommended_interval_months" integer NOT NULL,
        "next_due_date" date,
        "provider_name" varchar(200),
        "provider_phone" varchar(50),
        "provider_address" text,
        "snoozed_until" date,
        "notes" text,
        "is_active" boolean NOT NULL DEFAULT true,
        "is_seeded" boolean NOT NULL DEFAULT false,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_preventive_care_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_preventive_care_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "qr_visibility" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "emergency_token" varchar(500) NOT NULL,
        "show_age" boolean NOT NULL DEFAULT false,
        "show_date_of_birth" boolean NOT NULL DEFAULT false,
        "show_blood_type" boolean NOT NULL DEFAULT false,
        "show_medical_conditions" boolean NOT NULL DEFAULT false,
        "show_allergies" boolean NOT NULL DEFAULT false,
        "show_medications" boolean NOT NULL DEFAULT false,
        "show_prescribing_doctors" boolean NOT NULL DEFAULT false,
        "show_pharmacy" boolean NOT NULL DEFAULT false,
        "show_emergency_contact_name" boolean NOT NULL DEFAULT false,
        "show_emergency_contact_phone" boolean NOT NULL DEFAULT false,
        "show_primary_care_doctor" boolean NOT NULL DEFAULT false,
        "show_insurance" boolean NOT NULL DEFAULT false,
        "show_pinned_notes" boolean NOT NULL DEFAULT false,
        "well_wishes_enabled" boolean NOT NULL DEFAULT false,
        "public_slug" varchar(100),
        "public_page_bio" text,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_qr_visibility_id" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_qr_visibility_profile_id" UNIQUE ("profile_id"),
        CONSTRAINT "UQ_qr_visibility_emergency_token" UNIQUE ("emergency_token"),
        CONSTRAINT "UQ_qr_visibility_public_slug" UNIQUE ("public_slug"),
        CONSTRAINT "FK_qr_visibility_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "well_wishes" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "sender_name" varchar(200) NOT NULL,
        "sender_email" varchar(255),
        "message" text NOT NULL,
        "status" "well_wishes_status_enum" NOT NULL DEFAULT 'pending',
        "reviewed_by" uuid,
        "reviewed_at" timestamptz,
        "ip_address" varchar(45),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_well_wishes_id" PRIMARY KEY ("id"),
        CONSTRAINT "CHK_WELL_WISH_MESSAGE_LENGTH" CHECK (char_length("message") <= 500),
        CONSTRAINT "FK_well_wishes_profile_id_care_profiles_id" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_well_wishes_reviewed_by_users_id" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL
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
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE IF EXISTS "audit_logs"');
    await queryRunner.query('DROP TABLE IF EXISTS "well_wishes"');
    await queryRunner.query('DROP TABLE IF EXISTS "qr_visibility"');
    await queryRunner.query('DROP TABLE IF EXISTS "preventive_care"');
    await queryRunner.query('DROP TABLE IF EXISTS "todos"');
    await queryRunner.query('DROP TABLE IF EXISTS "contacts"');
    await queryRunner.query('DROP TABLE IF EXISTS "care_circle_members"');
    await queryRunner.query('DROP TABLE IF EXISTS "bills"');
    await queryRunner.query('DROP TABLE IF EXISTS "symptom_journal"');
    await queryRunner.query('DROP TABLE IF EXISTS "daily_checkins"');
    await queryRunner.query('DROP TABLE IF EXISTS "notes"');
    await queryRunner.query('DROP TABLE IF EXISTS "documents"');
    await queryRunner.query('DROP TABLE IF EXISTS "appointments"');
    await queryRunner.query('DROP TABLE IF EXISTS "vitals"');
    await queryRunner.query('DROP TABLE IF EXISTS "medication_doses"');
    await queryRunner.query('DROP TABLE IF EXISTS "medications"');
    await queryRunner.query('DROP TABLE IF EXISTS "user_security_tokens"');
    await queryRunner.query('DROP TABLE IF EXISTS "terms_acceptances"');
    await queryRunner.query('DROP TABLE IF EXISTS "user_guide_progress"');
    await queryRunner.query('DROP TABLE IF EXISTS "user_preferences"');
    await queryRunner.query('DROP TABLE IF EXISTS "subscriptions"');
    await queryRunner.query('DROP TABLE IF EXISTS "care_profiles"');
    await queryRunner.query('DROP TABLE IF EXISTS "users"');

    for (const definition of [...ENUMS].reverse()) {
      await queryRunner.query(`DROP TYPE IF EXISTS "${definition.name}"`);
    }
  }
}
