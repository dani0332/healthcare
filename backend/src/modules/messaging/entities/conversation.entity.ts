import { Column, CreateDateColumn, Entity, Index, JoinColumn, ManyToOne, OneToMany, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { AdminUserEntity } from '../../admin-access/entities/admin-user.entity';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { ConversationParticipantEntity } from './conversation-participant.entity';
import { MessageEntity } from './message.entity';

export enum ConversationKind {
  DIRECT = 'direct',
  GROUP = 'group',
}

/**
 * A thread. Either a two-person conversation or a named group.
 *
 * Participants are not stored here because a conversation can mix the two identity tables:
 * an admin talking to a caregiver has one participant from `admin_users` and one from
 * `users`. See `ConversationParticipantEntity` for why those stay separate columns.
 */
@Entity('conversations')
export class ConversationEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 20, default: ConversationKind.DIRECT })
  kind!: ConversationKind;

  /** Groups only. A direct thread is titled by whoever the viewer is talking to. */
  @Column({ type: 'varchar', length: 150, nullable: true })
  title!: string | null;

  /**
   * The care profile a thread is about, when it is about one.
   *
   * Null for admin-initiated threads: support talking to a caregiver about their billing is
   * not about a patient, and forcing a profile onto it would file private platform
   * correspondence inside a patient's record.
   */
  @Column({ name: 'profile_id', type: 'uuid', nullable: true })
  profileId!: string | null;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity | null;

  /**
   * Identity-ordered fingerprint of a direct thread's two participants, under a unique
   * index. Opening a direct conversation is therefore idempotent without a transaction:
   * two tabs both pressing "Message" race on the insert, one wins, the other reads the
   * winner's row back. Null for groups, which are allowed to repeat.
   */
  @Column({ name: 'direct_key', type: 'varchar', length: 200, nullable: true })
  directKey!: string | null;

  @Column({ name: 'created_by_user_id', type: 'uuid', nullable: true })
  createdByUserId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_user_id' })
  createdByUser!: UserEntity | null;

  @Column({ name: 'created_by_admin_id', type: 'uuid', nullable: true })
  createdByAdminId!: string | null;

  @ManyToOne(() => AdminUserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_admin_id' })
  createdByAdmin!: AdminUserEntity | null;

  /**
   * Denormalised so the conversation list sorts and pages in one indexed query instead of
   * a correlated max() over every thread's messages. Null until the first message.
   */
  @Index()
  @Column({ name: 'last_message_at', type: 'timestamptz', nullable: true })
  lastMessageAt!: Date | null;

  @OneToMany(() => ConversationParticipantEntity, (participant) => participant.conversation)
  participants!: ConversationParticipantEntity[];

  @OneToMany(() => MessageEntity, (message) => message.conversation)
  messages!: MessageEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
