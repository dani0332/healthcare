import { MigrationInterface, QueryRunner } from 'typeorm';

export class MoveQrEmergencyDetailsToProfiles1750370000000 implements MigrationInterface {
  name = 'MoveQrEmergencyDetailsToProfiles1750370000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "care_profiles"
        ADD COLUMN IF NOT EXISTS "preferred_hospital_name" character varying(200),
        ADD COLUMN IF NOT EXISTS "preferred_hospital_location" character varying(300),
        ADD COLUMN IF NOT EXISTS "preferred_language" character varying(80),
        ADD COLUMN IF NOT EXISTS "additional_emergency_contacts" jsonb NOT NULL DEFAULT '[]'::jsonb
    `);

    await queryRunner.query(`
      UPDATE "care_profiles" AS profile
      SET
        "preferred_hospital_name" = COALESCE(profile."preferred_hospital_name", visibility."preferred_hospital_name"),
        "preferred_hospital_location" = COALESCE(profile."preferred_hospital_location", visibility."preferred_hospital_location"),
        "preferred_language" = COALESCE(profile."preferred_language", visibility."language"),
        "additional_emergency_contacts" = CASE
          WHEN profile."additional_emergency_contacts" = '[]'::jsonb
            THEN COALESCE(visibility."extra_emergency_contacts", '[]'::jsonb)
          ELSE profile."additional_emergency_contacts"
        END
      FROM "qr_visibility" AS visibility
      WHERE visibility."profile_id" = profile."id"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "care_profiles"
        DROP COLUMN IF EXISTS "additional_emergency_contacts",
        DROP COLUMN IF EXISTS "preferred_language",
        DROP COLUMN IF EXISTS "preferred_hospital_location",
        DROP COLUMN IF EXISTS "preferred_hospital_name"
    `);
  }
}
