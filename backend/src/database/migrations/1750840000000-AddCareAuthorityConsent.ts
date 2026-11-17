import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * The attestation that someone may enter another person's health information.
 *
 * Separate from `terms_acceptances` because it is a different claim. Accepting the Terms is
 * agreeing to how Welluna operates; this is a statement about the person's relationship to
 * the care recipient — that they are that person, or hold their permission or legal
 * authority. Folding the two together would make it impossible to answer "what exactly did
 * they attest to, and when" for either one.
 *
 * `consent_version` records which wording was shown. When the wording changes the record of
 * what an earlier user agreed to has to stay accurate, so a new version is a new row rather
 * than an update of the old one — which is also why there is no unique constraint on the
 * user alone.
 */
export class AddCareAuthorityConsent1750840000000 implements MigrationInterface {
  name = 'AddCareAuthorityConsent1750840000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "care_authority_consents" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "consent_version" varchar(50) NOT NULL,
        "accepted_at" timestamptz NOT NULL DEFAULT now(),
        "ip_address" varchar(45),
        "user_agent" varchar(500)
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_care_authority_consents_user" ON "care_authority_consents" ("user_id")
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_care_authority_consents_user_version"
        ON "care_authority_consents" ("user_id", "consent_version")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_care_authority_consents_user_version"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_care_authority_consents_user"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "care_authority_consents"`);
  }
}
