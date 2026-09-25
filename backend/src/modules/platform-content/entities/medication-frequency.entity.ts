import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * A database-editable medication frequency.
 *
 * Mirrors the shape documented at length in `medication-frequency.catalog.ts`, which remains
 * the seed and the fallback. The two interval fields keep their original meaning: `times`
 * handles repeats *inside* an interval, `intervalCount` handles the gap *between* intervals —
 * "four times daily" is four `times` with `intervalCount: 1`, not `intervalCount: 4`.
 *
 * `intervalUnit` stays a calendar unit (`day | week | month`) so stepping uses
 * `dayjs().add(n, unit)`. A fixed day count drifts: one month from the 20th is the 20th;
 * thirty days from the 20th is the 19th, then the 18th.
 */
@Entity('medication_frequencies')
export class MedicationFrequencyEntity {
  @PrimaryColumn({ type: 'varchar', length: 60 })
  key!: string;

  @Column({ type: 'varchar', length: 120 })
  label!: string;

  /** `HH:mm` slots within one interval, in the profile owner's timezone. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  times!: string[];

  @Column({ name: 'interval_unit', type: 'varchar', length: 10, nullable: true })
  intervalUnit!: 'day' | 'week' | 'month' | null;

  @Column({ name: 'interval_count', type: 'int', nullable: true })
  intervalCount!: number | null;

  @Column({ name: 'max_schedule_days', type: 'int', nullable: true })
  maxScheduleDays!: number | null;

  /** False for things like "as needed", which generate no scheduled doses. */
  @Column({ type: 'boolean', default: true })
  schedulable!: boolean;

  /** Alternate spellings matched when importing or parsing free text. */
  @Column({ type: 'jsonb', default: () => "'[]'::jsonb" })
  aliases!: string[];

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'sort_order', type: 'int', default: 0 })
  sortOrder!: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
