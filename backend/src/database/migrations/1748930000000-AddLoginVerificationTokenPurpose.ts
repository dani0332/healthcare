import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLoginVerificationTokenPurpose1748930000000 implements MigrationInterface {
  name = 'AddLoginVerificationTokenPurpose1748930000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_enum
          WHERE enumlabel = 'login_verification'
            AND enumtypid = 'user_security_tokens_purpose_enum'::regtype
        ) THEN
          ALTER TYPE "user_security_tokens_purpose_enum" ADD VALUE 'login_verification';
        END IF;
      END $$;
    `);
  }

  public async down(): Promise<void> {
    // Postgres enum values are not safely removable in a generic down migration.
  }
}
