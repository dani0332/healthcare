import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Real conversations, replacing a Messages page that was a view over care-feed notes.
 *
 * What shipped before kept whatever you typed in React state: it looked like a chat, it
 * acknowledged every send, and the message was gone on refresh. Nothing was ever written.
 *
 * The shape here exists to let an admin talk to a caregiver or a patient without admins
 * becoming rows in `users`. `admin_users` and `users` are deliberately disjoint — an
 * end-user session can never be escalated into an admin one because there is no flag to
 * flip — so participants and senders carry one nullable column per table plus a check that
 * exactly one is set, rather than a single id that would have to give up its foreign key.
 */
export class AddMessaging1750760000000 implements MigrationInterface {
  name = 'AddMessaging1750760000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "conversations" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "kind" varchar(20) NOT NULL DEFAULT 'direct',
        "title" varchar(150),
        -- Null when the thread is not about a patient: support discussing someone's billing
        -- does not belong filed inside a care record.
        "profile_id" uuid REFERENCES "care_profiles"("id") ON DELETE SET NULL,
        "direct_key" varchar(200),
        "created_by_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "created_by_admin_id" uuid REFERENCES "admin_users"("id") ON DELETE SET NULL,
        "last_message_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_conversations_kind" CHECK ("kind" IN ('direct', 'group')),
        -- A group is named; a direct thread is named by whoever you are talking to, so
        -- storing a title for it would mean storing it twice, once per point of view.
        CONSTRAINT "CHK_conversations_group_title" CHECK ("kind" <> 'group' OR "title" IS NOT NULL)
      )
    `);

    // The idempotency guarantee for direct threads. Both people pressing "Message" at once
    // race on this index; the loser reads the winner's row back instead of creating a
    // second thread that would hold half the conversation.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_conversations_direct_key"
      ON "conversations" ("direct_key") WHERE "direct_key" IS NOT NULL
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_conversations_last_message_at" ON "conversations" ("last_message_at")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "conversation_participants" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
        "user_id" uuid REFERENCES "users"("id") ON DELETE CASCADE,
        "admin_user_id" uuid REFERENCES "admin_users"("id") ON DELETE CASCADE,
        "is_owner" boolean NOT NULL DEFAULT false,
        "last_read_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        -- Exactly one identity. Without this a row could name both tables, or neither, and
        -- every read would have to decide what that meant.
        CONSTRAINT "CHK_conversation_participants_identity"
          CHECK (("user_id" IS NOT NULL)::int + ("admin_user_id" IS NOT NULL)::int = 1)
      )
    `);

    // Partial unique indexes rather than a plain UNIQUE: a null in a composite unique key
    // does not collide in Postgres, so UNIQUE(conversation_id, user_id) would happily
    // accept an unlimited number of admin rows.
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_conversation_participants_user"
      ON "conversation_participants" ("conversation_id", "user_id") WHERE "user_id" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_conversation_participants_admin"
      ON "conversation_participants" ("conversation_id", "admin_user_id") WHERE "admin_user_id" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_conversation_participants_user"
      ON "conversation_participants" ("user_id") WHERE "user_id" IS NOT NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_conversation_participants_admin"
      ON "conversation_participants" ("admin_user_id") WHERE "admin_user_id" IS NOT NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "messages" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "conversation_id" uuid NOT NULL REFERENCES "conversations"("id") ON DELETE CASCADE,
        -- SET NULL, not CASCADE: a thread has to stay readable after someone closes their
        -- account. A reply that outlives the question it answered is worse than a reply
        -- attributed to a name that is no longer in the system.
        "sender_user_id" uuid REFERENCES "users"("id") ON DELETE SET NULL,
        "sender_admin_id" uuid REFERENCES "admin_users"("id") ON DELETE SET NULL,
        "sender_name" varchar(200) NOT NULL,
        "body" text NOT NULL,
        "deleted_at" timestamptz,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_MESSAGES_BODY_LENGTH" CHECK (char_length("body") <= 4000)
      )
    `);

    // The transcript query: everything in one thread, newest last, with the id as the
    // tiebreak that makes cursor paging stable when two messages share a timestamp.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_messages_conversation_created"
      ON "messages" ("conversation_id", "created_at", "id")
    `);

    // --- Permissions ------------------------------------------------------
    // Granted to whoever already holds users.security — the roles that exist to deal with
    // customers directly, which is Super Admin, Support Admin, and Operations Admin.
    // Matching on an existing grant rather than naming slugs keeps a hand-built role
    // working the way its author intended.
    await queryRunner.query(`
      INSERT INTO "admin_role_permissions" ("role_id", "permission_key")
      SELECT DISTINCT "role_id", 'messages.read'
      FROM "admin_role_permissions"
      WHERE "permission_key" = 'users.security'
      ON CONFLICT ON CONSTRAINT "uq_admin_role_permissions_role_key" DO NOTHING
    `);
    await queryRunner.query(`
      INSERT INTO "admin_role_permissions" ("role_id", "permission_key")
      SELECT DISTINCT "role_id", 'messages.write'
      FROM "admin_role_permissions"
      WHERE "permission_key" = 'users.security'
      ON CONFLICT ON CONSTRAINT "uq_admin_role_permissions_role_key" DO NOTHING
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "admin_role_permissions" WHERE "permission_key" IN ('messages.read', 'messages.write')`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_messages_conversation_created"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "messages"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_conversation_participants_admin"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_conversation_participants_user"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_conversation_participants_admin"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_conversation_participants_user"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversation_participants"`);

    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_conversations_last_message_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_conversations_direct_key"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "conversations"`);
  }
}
