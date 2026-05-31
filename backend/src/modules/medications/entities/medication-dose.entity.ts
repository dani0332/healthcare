import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { MedicationEntity } from './medication.entity';

@Entity('medication_doses')
@Unique('uq_medication_doses_medication_id_scheduled_date', ['medicationId', 'scheduledDate'])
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

  @Column({ name: 'scheduled_date', type: 'date' })
  scheduledDate!: string;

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
}
