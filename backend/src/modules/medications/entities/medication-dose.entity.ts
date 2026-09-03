import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { MedicationEntity } from './medication.entity';

@Entity('medication_doses')
@Index('IDX_medication_doses_profile_id_scheduled_at', ['profileId', 'scheduledAt'])
@Index('IDX_medication_doses_medication_id_scheduled_at', ['medicationId', 'scheduledAt'])
@Index('UQ_medication_doses_medication_id_scheduled_at', ['medicationId', 'scheduledAt'], { unique: true })
export class MedicationDoseEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'medication_id', type: 'uuid' })
  medicationId!: string;

  @ManyToOne(() => MedicationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'medication_id' })
  medication!: MedicationEntity;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  /**
   * When this dose is due. **Null marks an ad-hoc dose** — an extra dose, an `As needed`
   * dose, or a legacy pre-migration row. Because it is nullable it can never be the sole
   * sort or filter key on a query spanning history; use `COALESCE(scheduled_at, taken_at)`
   * or those rows vanish from the result.
   */
  @Column({ name: 'scheduled_at', type: 'timestamptz', nullable: true })
  scheduledAt!: Date | null;

  /**
   * Write-only. Kept in sync as `taken_at !== null` and never read back — not in SQL, not
   * in service logic. Anything asking "was this taken?" checks `takenAt`. Dropped in a
   * later pass once the frontend stops reading it.
   */
  @Column({ type: 'boolean', default: false })
  taken!: boolean;

  @Column({ type: 'boolean', default: false })
  skipped!: boolean;

  @Column({ name: 'skip_reason', type: 'varchar', length: 500, nullable: true })
  skipReason!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'taken_at', type: 'timestamptz', nullable: true })
  takenAt!: Date | null;

  @Column({ name: 'logged_by', type: 'uuid', nullable: true })
  loggedById!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'logged_by' })
  loggedBy!: UserEntity | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
