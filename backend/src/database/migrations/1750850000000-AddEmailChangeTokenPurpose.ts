import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lets a security token stand for a pending change of login email.
 *
 * `user_security_tokens.purpose` is a Postgres enum, so a new kind of token is a schema
 * change rather than a code one. The pending address itself rides in the row's existing
 * `metadata` jsonb: holding it there rather than on `users` means an unconfirmed change
 * cannot be mistaken for a real address by anything that reads the user row, and it
 * disappears on its own when the token expires.
 *
 * `IF NOT EXISTS` so re-running against a database that already has the value is a no-op;
 * Postgres cannot add an enum value inside a transaction block on older versions, which is
 * why this is its own migration rather than part of a larger one.
 */
export class AddEmailChangeTokenPurpose1750850000000 implements MigrationInterface {
  name = 'AddEmailChangeTokenPurpose1750850000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ typname }] = await queryRunner.query(`
      SELECT t.typname
      FROM pg_type t
      JOIN pg_attribute a ON a.atttypid = t.oid
      JOIN pg_class c ON c.oid = a.attrelid
      WHERE c.relname = 'user_security_tokens' AND a.attname = 'purpose'
      LIMIT 1
    `);

    await queryRunner.query(`ALTER TYPE "${typname}" ADD VALUE IF NOT EXISTS 'email_change'`);
  }

  public async down(): Promise<void> {
    // Postgres cannot drop a value from an enum. Removing it would mean rebuilding the type
    // and rewriting the column, which risks far more than leaving an unused label behind.
  }
}
