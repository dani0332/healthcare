import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Records which Stripe events have been applied, so a retried delivery cannot apply twice.
 *
 * Stripe retries any webhook that does not return 2xx — with backoff, for up to three days —
 * and also redelivers when the connection drops after our side already committed. Until now
 * nothing recorded what had been handled, so a redelivered `checkout.session.completed`
 * re-ran its side effects and a redelivered `charge.refunded` could cancel a subscription
 * the customer had since restarted.
 */
export class AddStripeEventLedger1750740000000 implements MigrationInterface {
  name = 'AddStripeEventLedger1750740000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "stripe_events" (
        -- Stripe's own event id. Primary key, so the insert is the lock: concurrent
        -- deliveries of the same event race, one wins, the loser skips.
        "event_id" varchar(255) PRIMARY KEY,
        "event_type" varchar(120) NOT NULL,
        -- Null means delivery was seen but the handler did not finish. That is what lets a
        -- genuine Stripe retry through after a failure, while still blocking a duplicate of
        -- something already applied.
        "processed_at" timestamptz,
        "error_message" varchar(500),
        "received_at" timestamptz NOT NULL DEFAULT now()
      )
    `);

    // Supports "what failed recently" without scanning the whole ledger, which is the
    // question asked when reconciling a billing complaint.
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_stripe_events_unprocessed"
      ON "stripe_events" ("received_at") WHERE "processed_at" IS NULL
    `);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_stripe_events_type" ON "stripe_events" ("event_type")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_stripe_events_type"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_stripe_events_unprocessed"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "stripe_events"`);
  }
}
