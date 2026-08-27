import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMedicationStartAndEndDates1750611000000 implements MigrationInterface {
  name = 'AddMedicationStartAndEndDates1750611000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "start_date" date`);
    await queryRunner.query(`ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "end_date" date`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "medications" DROP COLUMN IF EXISTS "end_date"`);
    await queryRunner.query(`ALTER TABLE "medications" DROP COLUMN IF EXISTS "start_date"`);
  }
}
