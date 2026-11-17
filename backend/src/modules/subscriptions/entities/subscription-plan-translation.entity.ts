import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { UserPlan } from '../../users/entities/user.enums';
import { Locale } from '../../platform-content/locales';
import { SubscriptionPlanEntity } from './subscription-plan.entity';

/**
 * The customer-visible wording of a plan, per language.
 *
 * Only the words live here. Prices, limits, ordering and visibility stay on
 * `subscription_plans`, because those are the same number in every language and duplicating
 * them per locale would let the Spanish page advertise a different price from the English one
 * — a billing dispute waiting to happen, given Stripe charges one amount regardless.
 *
 * A missing row is normal: the plan falls back to the base row's English wording until
 * someone translates it. Nothing requires a complete set.
 */
@Entity('subscription_plan_translations')
export class SubscriptionPlanTranslationEntity {
  @PrimaryColumn({ name: 'plan_key', type: 'enum', enum: UserPlan })
  planKey!: UserPlan;

  @PrimaryColumn({ type: 'varchar', length: 10 })
  locale!: Locale;

  @ManyToOne(() => SubscriptionPlanEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'plan_key' })
  plan!: SubscriptionPlanEntity;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @Column({ type: 'varchar', length: 200 })
  tagline!: string;

  /** Bullet list shown on the pricing page. Same shape as the base row's `features`. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  features!: string[];

  /** Optional per-language badge ("Most popular"). Null falls back to the base row. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  badge!: string | null;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @Column({ name: 'updated_by_email', type: 'varchar', length: 255, nullable: true })
  updatedByEmail!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
