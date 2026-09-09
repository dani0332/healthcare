import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Backs the rate cap on LunaTag access notifications: the owner is emailed when their public
 * emergency link is opened, and this timestamp is what stops a leaked URL from inbox-bombing
 * them. Nullable, because a tag that has never been opened has no last-notified time — that is
 * a real absence, not a zero.
 */
export class AddQrAccessNotifiedAt1750650000000 implements MigrationInterface {
  name = 'AddQrAccessNotifiedAt1750650000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "qr_visibility" ADD COLUMN IF NOT EXISTS "access_notified_at" TIMESTAMP WITH TIME ZONE');
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "qr_visibility" DROP COLUMN IF EXISTS "access_notified_at"');
  }
}
