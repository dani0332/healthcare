import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';

@Entity('preventive_care')
export class PreventiveCareEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ name: 'care_type', type: 'varchar', length: 200 })
  careType!: string;

  @Column({ name: 'last_completed_date', type: 'date', nullable: true })
  lastCompletedDate!: string | null;

  @Column({ name: 'recommended_interval_months', type: 'integer' })
  recommendedIntervalMonths!: number;

  @Column({ name: 'next_due_date', type: 'date', nullable: true })
  nextDueDate!: string | null;

  @Column({ name: 'provider_name', type: 'varchar', length: 200, nullable: true })
  providerName!: string | null;

  @Column({ name: 'provider_phone', type: 'varchar', length: 50, nullable: true })
  providerPhone!: string | null;

  @Column({ name: 'provider_address', type: 'text', nullable: true })
  providerAddress!: string | null;

  @Column({ name: 'snoozed_until', type: 'date', nullable: true })
  snoozedUntil!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'is_seeded', type: 'boolean', default: false })
  isSeeded!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
