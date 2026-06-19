import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAiConversations1750200000000 implements MigrationInterface {
  name = 'AddAiConversations1750200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('CREATE EXTENSION IF NOT EXISTS "uuid-ossp"');

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "ai_conversations" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "profile_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "role" varchar(20) NOT NULL,
        "content" text NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ai_conversations_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ai_conversations_profile" FOREIGN KEY ("profile_id") REFERENCES "care_profiles"("id") ON DELETE CASCADE,
        CONSTRAINT "FK_ai_conversations_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_conversations_user_role_created"
      ON "ai_conversations" ("user_id", "role", "created_at")
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_ai_conversations_profile_created"
      ON "ai_conversations" ("profile_id", "created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_ai_conversations_profile_created"');
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_ai_conversations_user_role_created"');
    await queryRunner.query('DROP TABLE IF EXISTS "ai_conversations"');
  }
}
