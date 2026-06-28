import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTodoAssignedProfile1750560000000 implements MigrationInterface {
  name = 'AddTodoAssignedProfile1750560000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "todos" ADD COLUMN IF NOT EXISTS "assigned_profile_id" uuid`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_todos_assigned_profile_id" ON "todos" ("assigned_profile_id")`);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_todos_assigned_profile_id_care_profiles_id'
        ) THEN
          ALTER TABLE "todos"
          ADD CONSTRAINT "FK_todos_assigned_profile_id_care_profiles_id"
          FOREIGN KEY ("assigned_profile_id") REFERENCES "care_profiles"("id") ON DELETE SET NULL;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "todos" DROP CONSTRAINT IF EXISTS "FK_todos_assigned_profile_id_care_profiles_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_todos_assigned_profile_id"`);
    await queryRunner.query(`ALTER TABLE "todos" DROP COLUMN IF EXISTS "assigned_profile_id"`);
  }
}
