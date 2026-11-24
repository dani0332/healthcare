import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { DataSource } from 'typeorm';

@Injectable()
export class SchemaCompatibilityService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SchemaCompatibilityService.name);

  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap() {
    if (!this.dataSource.isInitialized) {
      return;
    }

    try {
      await this.dataSource.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "user_guide_progress"
        ADD COLUMN IF NOT EXISTS "completed_items" jsonb NOT NULL DEFAULT '[]'::jsonb
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "medications"
        ADD COLUMN IF NOT EXISTS "notes" text
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "todos"
        ADD COLUMN IF NOT EXISTS "completed_at" timestamptz
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "symptom_journal"
        ADD COLUMN IF NOT EXISTS "photo_key" varchar(1000)
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "notes"
        ADD COLUMN IF NOT EXISTS "author_role" varchar(50) NOT NULL DEFAULT 'family'
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "contacts"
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

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "bills"
        ADD COLUMN IF NOT EXISTS "paid_date" date
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "care_circle_members"
        ADD COLUMN IF NOT EXISTS "status" varchar(20) NOT NULL DEFAULT 'pending',
        ADD COLUMN IF NOT EXISTS "invite_accepted" boolean NOT NULL DEFAULT false
      `);

      await this.dataSource.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1
            FROM pg_type
            WHERE typname = 'daily_checkins_mood_enum'
          ) THEN
            IF NOT EXISTS (
              SELECT 1
              FROM pg_enum
              WHERE enumlabel = 'anxious'
                AND enumtypid = 'daily_checkins_mood_enum'::regtype
            ) THEN
              ALTER TYPE "daily_checkins_mood_enum" ADD VALUE 'anxious';
            END IF;

            IF NOT EXISTS (
              SELECT 1
              FROM pg_enum
              WHERE enumlabel = 'calm'
                AND enumtypid = 'daily_checkins_mood_enum'::regtype
            ) THEN
              ALTER TYPE "daily_checkins_mood_enum" ADD VALUE 'calm';
            END IF;
          END IF;

          IF EXISTS (
            SELECT 1
            FROM pg_type
            WHERE typname = 'todos_status_enum'
          ) THEN
            IF NOT EXISTS (
              SELECT 1
              FROM pg_enum
              WHERE enumlabel = 'completed'
                AND enumtypid = 'todos_status_enum'::regtype
            ) THEN
              ALTER TYPE "todos_status_enum" ADD VALUE 'completed';
            END IF;

            IF NOT EXISTS (
              SELECT 1
              FROM pg_enum
              WHERE enumlabel = 'cancelled'
                AND enumtypid = 'todos_status_enum'::regtype
            ) THEN
              ALTER TYPE "todos_status_enum" ADD VALUE 'cancelled';
            END IF;
          END IF;
        END
        $$;
      `);

      await this.dataSource.query(`
        ALTER TABLE IF EXISTS "documents"
        ADD COLUMN IF NOT EXISTS "file_path" varchar(1000),
        ADD COLUMN IF NOT EXISTS "file_type" varchar(100),
        ADD COLUMN IF NOT EXISTS "file_size" bigint,
        ADD COLUMN IF NOT EXISTS "storage_provider" varchar(100) NOT NULL DEFAULT 'aws_s3_private',
        ADD COLUMN IF NOT EXISTS "original_filename" varchar(300),
        ADD COLUMN IF NOT EXISTS "file_extension" varchar(20)
      `);

      await this.dataSource.query(`
        DO $$
        BEGIN
          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'documents' AND column_name = 's3_key'
          ) THEN
            EXECUTE 'ALTER TABLE "documents" ALTER COLUMN "s3_key" DROP NOT NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'documents' AND column_name = 's3_bucket'
          ) THEN
            EXECUTE 'ALTER TABLE "documents" ALTER COLUMN "s3_bucket" DROP NOT NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'documents' AND column_name = 's3_key'
          ) THEN
            EXECUTE 'UPDATE "documents"
                     SET "file_path" = COALESCE("file_path", "s3_key")
                     WHERE "file_path" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'documents' AND column_name = 's3_bucket'
          ) THEN
            EXECUTE 'UPDATE "documents"
                     SET "s3_bucket" = COALESCE("s3_bucket", "storage_provider", ''aws_s3_private'')
                     WHERE "s3_bucket" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'documents' AND column_name = 'mime_type'
          ) THEN
            EXECUTE 'UPDATE "documents"
                     SET "file_type" = COALESCE("file_type", "mime_type")
                     WHERE "file_type" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'documents' AND column_name = 'file_size_bytes'
          ) THEN
            EXECUTE 'UPDATE "documents"
                     SET "file_size" = COALESCE("file_size", "file_size_bytes")
                     WHERE "file_size" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'todos' AND column_name = 'completed_at'
          ) THEN
            EXECUTE 'UPDATE "todos"
                     SET "completed_at" = COALESCE("completed_at", "updated_at")
                     WHERE "status" IN (''completed'', ''done'')
                       AND "completed_at" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'symptom_journal' AND column_name = 'photo_path'
          ) THEN
            EXECUTE 'UPDATE "symptom_journal"
                     SET "photo_key" = COALESCE("photo_key", "photo_path")
                     WHERE "photo_key" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'care_circle_members' AND column_name = 'status'
          ) THEN
            EXECUTE 'UPDATE "care_circle_members"
                     SET "status" = CASE
                       WHEN "status" IS NULL OR "status" = '''' THEN
                         CASE
                           WHEN "user_id" IS NOT NULL OR "invite_accepted_at" IS NOT NULL THEN ''active''
                           ELSE ''pending''
                         END
                       ELSE "status"
                     END';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'care_circle_members' AND column_name = 'invite_accepted'
          ) THEN
            EXECUTE 'UPDATE "care_circle_members"
                     SET "invite_accepted" = CASE
                       WHEN "invite_accepted_at" IS NOT NULL OR "user_id" IS NOT NULL THEN true
                       ELSE COALESCE("invite_accepted", false)
                     END';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'profile_id'
          ) THEN
            EXECUTE 'ALTER TABLE "contacts" ALTER COLUMN "profile_id" DROP NOT NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'owner_id'
          ) THEN
            EXECUTE 'UPDATE "contacts" AS contact
                     SET "owner_id" = COALESCE(contact."owner_id", profile."owner_id")
                     FROM "care_profiles" AS profile
                     WHERE contact."profile_id" = profile."id"
                       AND contact."owner_id" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'first_name'
          ) THEN
            EXECUTE 'UPDATE "contacts"
                     SET "first_name" = COALESCE(
                       "first_name",
                       NULLIF(split_part(COALESCE("name", ''''), '' '', 1), ''''),
                       ''Contact''
                     )
                     WHERE "first_name" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'last_name'
          ) THEN
            EXECUTE 'UPDATE "contacts"
                     SET "last_name" = COALESCE(
                       "last_name",
                       NULLIF(btrim(substr(COALESCE("name", ''''), length(split_part(COALESCE("name", ''''), '' '', 1)) + 1)), '''')
                     )
                     WHERE "last_name" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'title'
          ) THEN
            EXECUTE 'UPDATE "contacts"
                     SET "title" = COALESCE("title", NULLIF("relationship", ''''))
                     WHERE "title" IS NULL';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'category'
          ) THEN
            EXECUTE 'UPDATE "contacts"
                     SET "category" = COALESCE(NULLIF("category", ''''), ''general'')
                     WHERE "category" IS NULL OR "category" = ''''';
          END IF;

          IF EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_name = 'contacts' AND column_name = 'is_favorite'
          ) THEN
            EXECUTE 'UPDATE "contacts"
                     SET "is_favorite" = COALESCE("is_favorite", false)
                     WHERE "is_favorite" IS NULL';
          END IF;

          -- contacts.first_name is deliberately nullable now. See the note above this query.
        END
        $$;
      `);

      /*
        A contact's `first_name` must stay nullable, and nothing here may force it back.

        This block used to end by re-applying `ALTER COLUMN "first_name" SET NOT NULL` on
        every boot. That predates organization contacts: when a contact could only be a
        person, a row without a first name was broken, and this was the net for databases
        that had one.

        `AddContactType1750870000000` then made a contact either a person *or* a business,
        dropped the NOT NULL, and added `CHK_contacts_named` to require one name or the
        other. This service runs on `onApplicationBootstrap` — *after* migrations — so every
        start quietly undid that migration. Saving any organization failed with a 23502 on a
        column the schema claimed was nullable, and the migration history looked clean
        throughout, which is what made it hard to see.

        Nothing replaces it. `CHK_contacts_named` is the rule now and covers both shapes.
      */
      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_contacts_owner_category_favorite"
        ON "contacts" ("owner_id", "category", "is_favorite")
      `);

      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_contacts_profile_favorite"
        ON "contacts" ("profile_id", "is_favorite", "created_at")
      `);

      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_bills_profile_due_status"
        ON "bills" ("profile_id", "due_date", "status")
      `);

      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_bills_profile_paid_date"
        ON "bills" ("profile_id", "paid_date")
      `);

      await this.dataSource.query(`
        CREATE TABLE IF NOT EXISTS "ai_conversations" (
          "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
          "profile_id" uuid NOT NULL,
          "user_id" uuid NOT NULL,
          "role" varchar(20) NOT NULL,
          "content" text NOT NULL,
          "created_at" timestamptz NOT NULL DEFAULT now(),
          CONSTRAINT "PK_ai_conversations_id" PRIMARY KEY ("id")
        )
      `);

      await this.dataSource.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'FK_ai_conversations_profile'
          ) THEN
            ALTER TABLE "ai_conversations"
            ADD CONSTRAINT "FK_ai_conversations_profile"
            FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE;
          END IF;

          IF NOT EXISTS (
            SELECT 1 FROM pg_constraint WHERE conname = 'FK_ai_conversations_user'
          ) THEN
            ALTER TABLE "ai_conversations"
            ADD CONSTRAINT "FK_ai_conversations_user"
            FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;
          END IF;
        END
        $$;
      `);

      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_ai_conversations_user_role_created"
        ON "ai_conversations" ("user_id", "role", "created_at")
      `);

      await this.dataSource.query(`
        CREATE INDEX IF NOT EXISTS "IDX_ai_conversations_profile_created"
        ON "ai_conversations" ("profile_id", "created_at")
      `);
    } catch (error) {
      this.logger.error('Schema compatibility repair failed.', error instanceof Error ? error.stack : String(error));
      throw error;
    }
  }
}
