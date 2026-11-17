import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';

export type AppointmentFrequency = 'daily' | 'weekly' | 'monthly';

/**
 * The rule behind a repeating appointment.
 *
 * Holds only the cadence. The details of each visit — title, doctor, location, notes — live
 * on the appointment rows themselves, because each occurrence can legitimately differ and
 * duplicating them here would give two places to disagree about what the visit is.
 */
@Entity('appointment_series')
export class AppointmentSeriesEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ type: 'varchar', length: 20 })
  frequency!: AppointmentFrequency;

  /** Every N of `frequency`: 2 with 'weekly' is fortnightly. */
  @Column({ type: 'int', default: 1 })
  interval!: number;

  /**
   * The series stops at the earlier of these two, and at least one is always set — a rule
   * with neither would generate for ever.
   */
  @Column({ name: 'until_date', type: 'timestamptz', nullable: true })
  untilDate!: Date | null;

  @Column({ name: 'occurrence_count', type: 'int', nullable: true })
  occurrenceCount!: number | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
