import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTodoLookupIndexes1749000000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_todos_profile_status_due"
      ON "todos" ("profile_id", "status", "due_date")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_todos_profile_status_due"');
  }
}
