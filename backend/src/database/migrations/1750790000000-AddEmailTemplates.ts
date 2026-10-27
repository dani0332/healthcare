import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lets the copy in system emails be edited from the admin console.
 *
 * Every word of every email was hardcoded, so changing "Verify your email" needed a
 * developer and a deploy. A row here overrides one template; templates with no row keep the
 * wording that ships in the registry, which is why this table starts empty and stays small.
 *
 * Editing is gated on its own permissions rather than the existing content ones. Marketing
 * copy and a password-reset email are not the same risk: a reworded reset email is a
 * ready-made phishing message sent from the real domain.
 */
export class AddEmailTemplates1750790000000 implements MigrationInterface {
  name = 'AddEmailTemplates1750790000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "email_templates" (
        -- From the code-owned registry, not a foreign key. A row whose key no longer
        -- exists is ignored rather than breaking a send.
        "key" varchar(100) PRIMARY KEY,
        "content" jsonb NOT NULL,
        "updated_by_admin_id" uuid REFERENCES "admin_users"("id") ON DELETE SET NULL,
        "updated_by_email" varchar(255),
        "updated_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Granted to whoever already publishes content — the roles that own customer-facing
    // wording — rather than to everyone who can read it.
    for (const permission of ['email_templates.read', 'email_templates.write']) {
      await queryRunner.query(
        `
        INSERT INTO "admin_role_permissions" ("role_id", "permission_key")
        SELECT DISTINCT "role_id", $1
        FROM "admin_role_permissions"
        WHERE "permission_key" = 'content.publish'
        ON CONFLICT ON CONSTRAINT "uq_admin_role_permissions_role_key" DO NOTHING
        `,
        [permission],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DELETE FROM "admin_role_permissions" WHERE "permission_key" IN ('email_templates.read', 'email_templates.write')`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "email_templates"`);
  }
}
