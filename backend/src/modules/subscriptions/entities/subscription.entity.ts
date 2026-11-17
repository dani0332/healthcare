import { Column, CreateDateColumn, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn, Unique } from 'typeorm';
import { UserPlan } from '../../users/entities/user.enums';
import { UserEntity } from '../../users/entities/user.entity';
import { SubscriptionStatus } from '../../shared/enums/domain.enums';

@Entity('subscriptions')
@Unique('uq_subscriptions_user_id', ['userId'])
export class SubscriptionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @OneToOne(() => UserEntity, (user) => user.subscription, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ name: 'stripe_customer_id', type: 'varchar', length: 255, nullable: true })
  stripeCustomerId!: string | null;

  @Column({ name: 'stripe_subscription_id', type: 'varchar', length: 255, nullable: true })
  stripeSubscriptionId!: string | null;

  @Column({ name: 'stripe_price_id', type: 'varchar', length: 255, nullable: true })
  stripePriceId!: string | null;

  @Column({ type: 'enum', enum: UserPlan, default: UserPlan.ESSENTIAL })
  plan!: UserPlan;

  @Column({ type: 'enum', enum: SubscriptionStatus })
  status!: SubscriptionStatus;

  @Column({ name: 'trial_ends_at', type: 'timestamptz', nullable: true })
  trialEndsAt!: Date | null;

  @Column({ name: 'current_period_start', type: 'timestamptz', nullable: true })
  currentPeriodStart!: Date | null;

  @Column({ name: 'current_period_end', type: 'timestamptz', nullable: true })
  currentPeriodEnd!: Date | null;

  @Column({ name: 'cancel_at_period_end', type: 'boolean', default: false })
  cancelAtPeriodEnd!: boolean;

  /**
   * When the trial-ending reminder was sent. Null means it is still owed.
   *
   * A timestamp rather than a flag because "when were they told" is the question asked
   * when a customer says they were charged without warning.
   */
  /**
   * A downgrade agreed now and applied at the end of the period already paid for.
   *
   * The client's rule: no proration and no refunds, and the customer keeps everything they
   * have until the day it runs out. So the plan does not move when the person confirms —
   * only this does.
   */
  @Column({ name: 'pending_plan', type: 'enum', enum: UserPlan, nullable: true })
  pendingPlan!: UserPlan | null;

  /** When it takes effect — the current period's end, as Stripe reports it. */
  @Column({ name: 'pending_plan_effective_at', type: 'timestamptz', nullable: true })
  pendingPlanEffectiveAt!: Date | null;

  /**
   * What the owner chose to keep active, decided at the moment they confirmed.
   *
   * Stored rather than recomputed, because weeks pass between the choice and the day it is
   * applied, and by then the arithmetic may have moved. Re-deciding on renewal morning
   * without asking anybody is how the wrong parent's record gets archived.
   */
  @Column({ name: 'pending_plan_selection', type: 'jsonb', default: () => "'{}'::jsonb" })
  pendingPlanSelection!: { profileIds?: string[]; circleMemberIds?: string[] };

  /** Stripe's subscription schedule carrying the price change. */
  @Column({ name: 'stripe_schedule_id', type: 'varchar', length: 255, nullable: true })
  stripeScheduleId!: string | null;

  @Column({ name: 'trial_ending_notified_at', type: 'timestamptz', nullable: true })
  trialEndingNotifiedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
