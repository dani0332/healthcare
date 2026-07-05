import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddTodoMedicalContact1750600000000 implements MigrationInterface {
  name = 'AddTodoMedicalContact1750600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "todos" ADD COLUMN IF NOT EXISTS "medical_contact_id" uuid`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_todos_medical_contact_id" ON "todos" ("medical_contact_id")`);
    await queryRunner.query(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM pg_constraint WHERE conname = 'FK_todos_medical_contact_id_contacts_id'
        ) THEN
          ALTER TABLE "todos"
          ADD CONSTRAINT "FK_todos_medical_contact_id_contacts_id"
          FOREIGN KEY ("medical_contact_id") REFERENCES "contacts"("id") ON DELETE SET NULL;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "todos" DROP CONSTRAINT IF EXISTS "FK_todos_medical_contact_id_contacts_id"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_todos_medical_contact_id"`);
    await queryRunner.query(`ALTER TABLE "todos" DROP COLUMN IF EXISTS "medical_contact_id"`);
  }
}
