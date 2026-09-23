import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import { UserPlan } from '../../users/entities/user.enums';

/**
 * Limits that are actually enforced.
 *
 * `null` means unlimited — deliberately distinct from `0`, which means "none allowed". The
 * previous `subscription-plans.ts` expressed these as marketing strings ("Up to 5 care circle
 * members"), which nothing could read, so nothing enforced them.
 */
export type SubscriptionPlanLimits = {
  maxProfiles: number | null;
  maxCircleMembersPerProfile: number | null;
  maxMedicationsPerProfile: number | null;
  maxUpcomingAppointments: number | null;
  vitalsHistoryDays: number | null;
  storageBytes: number | null;
  aiMonthlyMessages: number | null;
};

export const UNLIMITED_PLAN_LIMITS: SubscriptionPlanLimits = {
  maxProfiles: null,
  maxCircleMembersPerProfile: null,
  maxMedicationsPerProfile: null,
  maxUpcomingAppointments: null,
  vitalsHistoryDays: null,
  storageBytes: null,
  aiMonthlyMessages: null,
};

@Entity('subscription_plans')
export class SubscriptionPlanEntity {
  @PrimaryColumn({ type: 'enum', enum: UserPlan })
  key!: UserPlan;

  @Column({ type: 'varchar', length: 80 })
  name!: string;

  @Column({ type: 'varchar', length: 200 })
  tagline!: string;

  @Column({ name: 'monthly_price', type: 'numeric', precision: 10, scale: 2 })
  monthlyPrice!: string;

  @Column({ name: 'annual_price', type: 'numeric', precision: 10, scale: 2 })
  annualPrice!: string;

  @Column({ name: 'annual_total', type: 'numeric', precision: 10, scale: 2 })
  annualTotal!: string;

  @Column({ type: 'boolean', default: false })
  highlighted!: boolean;

  @Column({ type: 'varchar', length: 60, nullable: true })
  badge!: string | null;

  /** Marketing bullets shown on the pricing page. Presentation only — see `limits`. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  features!: string[];

  @Column({ type: 'jsonb' })
  limits!: SubscriptionPlanLimits;

  /** Hidden from the public pricing page. Existing subscribers keep their entitlements. */
  @Column({ name: 'is_public', type: 'boolean', default: true })
  isPublic!: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
