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

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_enum
          WHERE enumlabel = 'completed'
            AND enumtypid = 'todos_status_enum'::regtype
        ) THEN
          ALTER TYPE "todos_status_enum" ADD VALUE 'completed';
        END IF;
      END $$;
    `);

    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1
          FROM pg_enum
          WHERE enumlabel = 'cancelled'
            AND enumtypid = 'todos_status_enum'::regtype
        ) THEN
          ALTER TYPE "todos_status_enum" ADD VALUE 'cancelled';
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
