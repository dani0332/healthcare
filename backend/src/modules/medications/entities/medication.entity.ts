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

  @Column({ name: 'refills_remaining', type: 'integer', nullable: true })
  refillsRemaining!: number | null;

  @Column({ type: 'text', nullable: true })
  uses!: string | null;

  @Column({ name: 'side_effects', type: 'text', nullable: true })
  sideEffects!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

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
