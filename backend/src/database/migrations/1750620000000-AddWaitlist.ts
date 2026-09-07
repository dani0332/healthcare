import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddWaitlist1750620000000 implements MigrationInterface {
  name = 'AddWaitlist1750620000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "waitlist" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "first_name" varchar(120) NOT NULL,
        "last_name" varchar(120) NOT NULL,
        "email" varchar(255) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "updated_at" timestamptz NOT NULL DEFAULT now(),
        "deleted_at" timestamptz,
        CONSTRAINT "PK_waitlist_id" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_waitlist_email_active"
      ON "waitlist" ("email") WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_waitlist_created_at" ON "waitlist" ("created_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_waitlist_created_at"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_waitlist_email_active"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "waitlist"`);
  }
}