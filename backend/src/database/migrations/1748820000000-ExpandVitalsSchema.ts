import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpandVitalsSchema1748820000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "weight_value" numeric(8,2)`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "weight_unit" varchar(20)`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "temperature_value" numeric(5,2)`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "temperature_unit" varchar(10)`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "oxygen_saturation" integer`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "created_at" timestamptz NOT NULL DEFAULT now()`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "updated_at" timestamptz NOT NULL DEFAULT now()`);
    await queryRunner.query(`ALTER TABLE "vitals" ADD COLUMN IF NOT EXISTS "deleted_at" timestamptz`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_vitals_profile_type_time" ON "vitals" ("profile_id", "vital_type", "measured_at" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_vitals_profile_type_time"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "deleted_at"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "updated_at"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "created_at"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "oxygen_saturation"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "temperature_unit"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "temperature_value"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "weight_unit"`);
    await queryRunner.query(`ALTER TABLE "vitals" DROP COLUMN IF EXISTS "weight_value"`);
  }
}
