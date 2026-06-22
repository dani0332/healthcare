import { MigrationInterface, QueryRunner } from 'typeorm';

export class RelaxLegacyContactName1750340000000 implements MigrationInterface {
  name = 'RelaxLegacyContactName1750340000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('contacts', 'name'))) return;

    await queryRunner.query(`
      UPDATE "contacts"
      SET "name" = COALESCE(
        NULLIF(btrim("name"), ''),
        NULLIF(btrim(concat_ws(' ', "first_name", "last_name")), ''),
        NULLIF(btrim("organization"), ''),
        'Contact'
      )
      WHERE "name" IS NULL OR btrim("name") = ''
    `);

    await queryRunner.query(`
      ALTER TABLE "contacts"
      ALTER COLUMN "name" DROP NOT NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasColumn('contacts', 'name'))) return;

    await queryRunner.query(`
      UPDATE "contacts"
      SET "name" = COALESCE(
        NULLIF(btrim("name"), ''),
        NULLIF(btrim(concat_ws(' ', "first_name", "last_name")), ''),
        NULLIF(btrim("organization"), ''),
        'Contact'
      )
      WHERE "name" IS NULL OR btrim("name") = ''
    `);
    await queryRunner.query('ALTER TABLE "contacts" ALTER COLUMN "name" SET NOT NULL');
  }
}
