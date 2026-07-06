import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { TodoPriority, TodoStatus } from '../../shared/enums/domain.enums';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { ContactEntity } from '../../contacts/entities/contact.entity';

@Entity('todos')
export class TodoEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ type: 'varchar', length: 300 })
  title!: string;

  @Column({ type: 'text', nullable: true })
  description!: string | null;

  @Column({ type: 'enum', enum: TodoPriority, default: TodoPriority.MEDIUM })
  priority!: TodoPriority;

  @Column({ type: 'enum', enum: TodoStatus, default: TodoStatus.PENDING })
  status!: TodoStatus;

  @Column({ name: 'assigned_to_email', type: 'varchar', length: 255, nullable: true })
  assignedToEmail!: string | null;

  @Column({ name: 'assigned_to_name', type: 'varchar', length: 200, nullable: true })
  assignedToName!: string | null;

  @Column({ name: 'assigned_profile_id', type: 'uuid', nullable: true })
  assignedProfileId!: string | null;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'assigned_profile_id' })
  assignedProfile!: CareProfileEntity | null;

  @Column({ name: 'medical_contact_id', type: 'uuid', nullable: true })
  medicalContactId!: string | null;

  @ManyToOne(() => ContactEntity, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'medical_contact_id' })
  medicalContact!: ContactEntity | null;

  @Column({ name: 'due_date', type: 'date', nullable: true })
  dueDate!: string | null;

  @Column({ name: 'notify_on_complete', type: 'boolean', default: false })
  notifyOnComplete!: boolean;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;

  @Column({ name: 'created_by', type: 'uuid', nullable: true })
  createdById!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by' })
  createdBy!: UserEntity | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
