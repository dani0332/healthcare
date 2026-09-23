import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * An admin-editable screening rule.
 *
 * Eligibility was a JavaScript predicate in `preventive-care.rules.ts`, which cannot be
 * stored or safely edited as data. It is declarative here — `minAge` / `maxAge` / `sex` —
 * which covers every rule the code expressed, and rules out storing executable text in a
 * column that an admin can type into.
 *
 * These are clinical recommendations, so edits require `settings.clinical`, not the ordinary
 * catalog permission.
 */
@Entity('preventive_care_rules')
export class PreventiveCareRuleEntity {
  @PrimaryColumn({ type: 'varchar', length: 80 })
  id!: string;

  @Column({ type: 'varchar', length: 160 })
  name!: string;

  @Column({ type: 'text' })
  description!: string;

  /** The guideline body behind the recommendation, e.g. USPSTF or CDC. */
  @Column({ type: 'varchar', length: 20 })
  source!: string;

  @Column({ name: 'frequency_months', type: 'int' })
  frequencyMonths!: number;

  @Column({ name: 'min_age', type: 'int', default: 0 })
  minAge!: number;

  /** Null means no upper bound. */
  @Column({ name: 'max_age', type: 'int', nullable: true })
  maxAge!: number | null;

  /** Null means the rule applies regardless of recorded sex. */
  @Column({ type: 'varchar', length: 10, nullable: true })
  sex!: 'male' | 'female' | null;

  @Column({ type: 'varchar', length: 20, default: 'recommended' })
  priority!: 'essential' | 'recommended' | 'optional';

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
