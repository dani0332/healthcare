import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';

/**
 * A notice this person has already read.
 *
 * The bell's notices are derived from the care record rather than stored, so this records
 * only the read side. The key is opaque on purpose: one notice is about a todo and the next
 * about an appointment, and a column that could reference either would reference neither.
 */
@Entity('notification_reads')
export class NotificationReadEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  /** Null for a notice that is not about one profile in particular. */
  @Column({ name: 'profile_id', type: 'uuid', nullable: true })
  profileId!: string | null;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity | null;

  @Column({ name: 'notice_key', type: 'varchar', length: 200 })
  noticeKey!: string;

  @CreateDateColumn({ name: 'read_at', type: 'timestamptz' })
  readAt!: Date;
}
