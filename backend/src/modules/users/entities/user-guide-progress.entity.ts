import { Column, CreateDateColumn, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { UserEntity } from './user.entity';

@Entity('user_guide_progress')
export class UserGuideProgressEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid', unique: true })
  userId!: string;

  @OneToOne(() => UserEntity, (user) => user.guideProgress, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  @Column({ name: 'current_step', type: 'varchar', length: 100, default: 'welcome' })
  currentStep!: string;

  @Column({ name: 'completed_steps', type: 'jsonb', default: () => `'[]'::jsonb` })
  completedSteps!: string[];

  @Column({ name: 'completed_items', type: 'jsonb', default: () => `'[]'::jsonb` })
  completedItems!: string[];

  @Column({ name: 'last_route', type: 'varchar', length: 255, nullable: true })
  lastRoute!: string | null;

  @Column({ name: 'active_profile_id', type: 'uuid', nullable: true })
  activeProfileId!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
