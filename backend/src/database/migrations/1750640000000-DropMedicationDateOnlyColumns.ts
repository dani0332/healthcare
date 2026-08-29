import { MigrationInterface, QueryRunner } from 'typeorm';

export class DropMedicationDateOnlyColumns1750640000000 implements MigrationInterface {
  name = 'DropMedicationDateOnlyColumns1750640000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "medications" DROP COLUMN IF EXISTS "start_date"');
    await queryRunner.query('ALTER TABLE "medications" DROP COLUMN IF EXISTS "end_date"');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "start_date" date');
    await queryRunner.query('ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "end_date" date');
  }
}
