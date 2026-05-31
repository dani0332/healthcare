import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('symptom_journal')
export class SymptomJournalEntryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ type: 'varchar', length: 300 })
  symptom!: string;

  @Column({ type: 'smallint', nullable: true })
  severity!: number | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  duration!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'occurred_at', type: 'timestamptz' })
  occurredAt!: Date;

  @Column({ name: 'photo_key', type: 'varchar', length: 1000, nullable: true })
  photoKey!: string | null;

  @Column({ name: 'logged_by', type: 'uuid', nullable: true })
  loggedById!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'logged_by' })
  loggedBy!: UserEntity | null;

  @Column({ name: 'logged_by_name', type: 'varchar', length: 200, nullable: true })
  loggedByName!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
