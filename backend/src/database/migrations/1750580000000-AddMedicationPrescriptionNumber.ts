import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddMedicationPrescriptionNumber1750580000000 implements MigrationInterface {
  name = 'AddMedicationPrescriptionNumber1750580000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "medications" ADD COLUMN IF NOT EXISTS "prescription_number" varchar(120)`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "medications" DROP COLUMN IF EXISTS "prescription_number"`);
  }
}
