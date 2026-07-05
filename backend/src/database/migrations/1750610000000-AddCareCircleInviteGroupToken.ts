import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddCareCircleInviteGroupToken1750610000000 implements MigrationInterface {
  name = 'AddCareCircleInviteGroupToken1750610000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "care_circle_members" ADD COLUMN IF NOT EXISTS "invite_group_token" varchar(500)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_care_circle_members_invite_group_token" ON "care_circle_members" ("invite_group_token")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_care_circle_members_invite_group_token"`);
    await queryRunner.query(`ALTER TABLE "care_circle_members" DROP COLUMN IF EXISTS "invite_group_token"`);
  }
}
