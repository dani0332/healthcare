import { Column, CreateDateColumn, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { OnboardingPrimaryConcern, UserMode } from './user.enums';
import { UserEntity } from './user.entity';

@Entity('user_preferences')
export class UserPreferencesEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @OneToOne(() => UserEntity, (user) => user.preferences, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ type: 'enum', enum: UserMode, default: UserMode.CAREGIVER })
  mode!: UserMode;

  @Column({ name: 'notification_settings', type: 'jsonb', default: () => `'{}'::jsonb` })
  notificationSettings!: Record<string, unknown>;

  @Column({ name: 'primary_concern', type: 'varchar', length: 50, nullable: true })
  primaryConcern!: OnboardingPrimaryConcern | null;

  @Column({ name: 'onboarding_completed', type: 'boolean', default: false })
  onboardingCompleted!: boolean;

  /**
   * The care profile this account opens on. Null means "choose for me", which is what every
   * account did before this existed.
   */
  @Column({ name: 'default_profile_id', type: 'uuid', nullable: true })
  defaultProfileId!: string | null;

  @Column({ name: 'onboarding_checklist_dismissed', type: 'boolean', default: false })
  onboardingChecklistDismissed!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
