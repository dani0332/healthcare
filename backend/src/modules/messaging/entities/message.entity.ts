import { Check, Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { AdminUserEntity } from '../../admin-access/entities/admin-user.entity';
import { UserEntity } from '../../users/entities/user.entity';
import { ConversationEntity } from './conversation.entity';

export const MESSAGE_MAX_LENGTH = 4000;

@Entity('messages')
@Check('CHK_MESSAGES_BODY_LENGTH', `char_length("body") <= ${MESSAGE_MAX_LENGTH}`)
export class MessageEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'conversation_id', type: 'uuid' })
  conversationId!: string;

  @ManyToOne(() => ConversationEntity, (conversation) => conversation.messages, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'conversation_id' })
  conversation!: ConversationEntity;

  @Column({ name: 'sender_user_id', type: 'uuid', nullable: true })
  senderUserId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sender_user_id' })
  senderUser!: UserEntity | null;

  @Column({ name: 'sender_admin_id', type: 'uuid', nullable: true })
  senderAdminId!: string | null;

  @ManyToOne(() => AdminUserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'sender_admin_id' })
  senderAdmin!: AdminUserEntity | null;

  /**
   * The sender's name as it was when they sent it, the way the care feed stores it.
   *
   * Both sender columns are `SET NULL` on delete, because a thread has to stay readable
   * after someone closes their account — a reply that loses the question it answered is
   * worse than a reply attributed to a name no longer in the system.
   */
  @Column({ name: 'sender_name', type: 'varchar', length: 200 })
  senderName!: string;

  @Column({ type: 'text' })
  body!: string;

  /**
   * Soft delete. A hard delete would leave the surrounding replies answering nothing, and
   * in a care context the fact that something was said and withdrawn is itself a record.
   */
  @Column({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
