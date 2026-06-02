import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCareWorkspaceLookupIndexes1748920000000 implements MigrationInterface {
  name = 'AddCareWorkspaceLookupIndexes1748920000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_care_profiles_owner_deleted_created" ON "care_profiles" ("owner_id", "deleted_at", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_medications_profile_deleted_created" ON "medications" ("profile_id", "deleted_at", "created_at" DESC)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_terms_acceptances_user_version" ON "terms_acceptances" ("user_id", "terms_version")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_terms_acceptances_user_version"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_medications_profile_deleted_created"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_care_profiles_owner_deleted_created"`);
  }
}
