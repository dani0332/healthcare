import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';

@Entity('medications')
export class MedicationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ type: 'varchar', length: 200 })
  name!: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  dosage!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  frequency!: string | null;

  @Column({ name: 'prescribing_doctor', type: 'varchar', length: 200, nullable: true })
  prescribingDoctor!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  pharmacy!: string | null;

  @Column({ name: 'refill_date', type: 'date', nullable: true })
  refillDate!: string | null;

  @Column({ name: 'start_date', type: 'date', nullable: true })
  startDate!: string | null;

  @Column({ name: 'end_date', type: 'date', nullable: true })
  endDate!: string | null;

  @Column({ name: 'refills_remaining', type: 'integer', nullable: true })
  refillsRemaining!: number | null;

  @Column({ name: 'prescription_number', type: 'varchar', length: 120, nullable: true })
  prescriptionNumber!: string | null;

  @Column({ type: 'text', nullable: true })
  uses!: string | null;

  @Column({ name: 'side_effects', type: 'text', nullable: true })
  sideEffects!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'attachment_key', type: 'varchar', length: 600, nullable: true })
  attachmentKey!: string | null;

  @Column({ name: 'attachment_filename', type: 'varchar', length: 255, nullable: true })
  attachmentFilename!: string | null;

  @Column({ name: 'attachment_mime_type', type: 'varchar', length: 120, nullable: true })
  attachmentMimeType!: string | null;

  @Column({ name: 'attachment_size', type: 'bigint', nullable: true })
  attachmentSize!: string | null;

  /**
   * The first instant a dose may be scheduled for. Null means this medication has no
   * schedule and generates nothing. A timestamp rather than a date so the client can
   * state whether a medication added this evening backfills the morning's slots.
   */
  @Column({ name: 'start_at', type: 'timestamptz', nullable: true })
  startAt!: Date | null;

  /**
   * The last instant a dose may be scheduled for. Null means no schedule. Not the same
   * as `isActive` — a medication can be active with an expired schedule, which is the
   * *schedule ended* state the dashboard surfaces.
   */
  @Column({ name: 'end_at', type: 'timestamptz', nullable: true })
  endAt!: Date | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'needs_review', type: 'boolean', default: false })
  needsReview!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
