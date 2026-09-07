import { MigrationInterface, QueryRunner } from 'typeorm';

export class AlignTodoStatusesWithOldFrontend1749300000000 implements MigrationInterface {
  name = 'AlignTodoStatusesWithOldFrontend1749300000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM information_schema.columns
          WHERE table_name = 'todos' AND column_name = 'completed_at'
        ) THEN
          ALTER TABLE "todos" ADD COLUMN "completed_at" timestamptz;
        END IF;
      END $$;
    `);

    // PostgreSQL refuses to use a label added by ALTER TYPE ... ADD VALUE inside
    // the transaction that added it, which is fatal here because the UPDATE below
    // writes 'completed'. Migrations run under a single transaction
    // (migrationsTransactionMode defaults to 'all'), so that error aborts the whole
    // chain and a database can never be built from scratch. Replacing the type
    // outright sidesteps the restriction: labels of a type CREATEd in this
    // transaction are usable immediately. 'done' is retained so the USING cast can
    // still read existing rows.
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_enum
          WHERE enumlabel = 'completed'
            AND enumtypid = 'todos_status_enum'::regtype
        ) THEN
          ALTER TYPE "todos_status_enum" RENAME TO "todos_status_enum_old";

          CREATE TYPE "todos_status_enum" AS ENUM (
            'pending', 'in_progress', 'done', 'completed', 'cancelled'
          );

          ALTER TABLE "todos" ALTER COLUMN "status" DROP DEFAULT;
          ALTER TABLE "todos"
            ALTER COLUMN "status" TYPE "todos_status_enum"
            USING "status"::text::"todos_status_enum";
          ALTER TABLE "todos" ALTER COLUMN "status" SET DEFAULT 'pending';

          DROP TYPE "todos_status_enum_old";
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      UPDATE "todos"
      SET
        "status" = 'completed',
        "completed_at" = COALESCE("completed_at", "updated_at")
      WHERE "status" = 'done'
    `);
  }

  public async down(): Promise<void> {
    // Intentionally irreversible because PostgreSQL enum value removal is unsafe.
  }
}
