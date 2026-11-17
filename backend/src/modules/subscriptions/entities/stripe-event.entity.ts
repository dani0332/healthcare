import { Column, CreateDateColumn, Entity, PrimaryColumn } from 'typeorm';

/**
 * One row per Stripe event this service has finished processing.
 *
 * Stripe retries any webhook that does not return 2xx, with backoff, for up to three days —
 * and will also redeliver after a transient network failure where our side actually
 * succeeded. Without a record of what has already been applied, a retried
 * `checkout.session.completed` re-runs its side effects, and a retried `charge.refunded`
 * cancels a subscription the customer has since re-started.
 *
 * The event id is the primary key, so the insert itself is the lock: two concurrent
 * deliveries of the same event race, one wins, and the loser sees a unique violation and
 * skips. That is why the row is written *before* the handler runs rather than after.
 *
 * Rows are kept rather than pruned on a TTL — the table grows slowly, and "did we ever
 * process this event" is a question worth being able to answer months later when reconciling
 * a billing dispute.
 */
@Entity('stripe_events')
export class StripeEventEntity {
  /** Stripe's own event id, e.g. `evt_1Abc…`. */
  @PrimaryColumn({ name: 'event_id', type: 'varchar', length: 255 })
  eventId!: string;

  @Column({ name: 'event_type', type: 'varchar', length: 120 })
  eventType!: string;

  /**
   * Set once the handler returns. A row with this null means delivery was seen but
   * processing did not finish — worth looking at, and distinguishable from a clean skip.
   */
  @Column({ name: 'processed_at', type: 'timestamptz', nullable: true })
  processedAt!: Date | null;

  /** Populated when the handler threw, so a failure is visible without digging through logs. */
  @Column({ name: 'error_message', type: 'varchar', length: 500, nullable: true })
  errorMessage!: string | null;

  @CreateDateColumn({ name: 'received_at', type: 'timestamptz' })
  receivedAt!: Date;
}
