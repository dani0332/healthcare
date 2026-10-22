import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { AdminUserEntity } from '../../admin-access/entities/admin-user.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { ConversationEntity } from './conversation.entity';

/**
 * One person's membership of one thread.
 *
 * `userId` and `adminUserId` are separate nullable columns with a database check that
 * exactly one is set. The alternative — a single `participant_id` plus a `kind` discriminator
 * — reads tidier but gives up both foreign keys, and with it the guarantee that a
 * participant refers to an account that exists.
 *
 * Keeping them apart also preserves the boundary `AdminUserEntity` documents: admins are not
 * rows in `users`, and messaging does not become the one feature that quietly creates them
 * there.
 */
@Entity('conversation_participants')
export class ConversationParticipantEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'conversation_id', type: 'uuid' })
  conversationId!: string;

  @ManyToOne(() => ConversationEntity, (conversation) => conversation.participants, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation!: ConversationEntity;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity | null;

  @Column({ name: 'admin_user_id', type: 'uuid', nullable: true })
  adminUserId!: string | null;

  @ManyToOne(() => AdminUserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'admin_user_id' })
  adminUser!: AdminUserEntity | null;

  /** Whoever created a group. Only an owner may rename it or change who is in it. */
  @Column({ name: 'is_owner', type: 'boolean', default: false })
  isOwner!: boolean;

  /**
   * Everything created after this instant counts as unread for this participant. A
   * timestamp rather than a per-message read table: the unread *count* is all the UI shows,
   * and that is one indexed count query instead of a row per message per participant.
   */
  @Column({ name: 'last_read_at', type: 'timestamptz', nullable: true })
  lastReadAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
