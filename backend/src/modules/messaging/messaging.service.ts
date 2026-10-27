import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, Repository } from 'typeorm';
import { AdminUserEntity } from '../admin-access/entities/admin-user.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { pickMemberRole } from '../profiles/profile-role.resolver';
import { UserEntity } from '../users/entities/user.entity';
import {
  AddParticipantsDto,
  CreateGroupConversationDto,
  ListMessagesQueryDto,
  MessagingDirectoryQueryDto,
  ParticipantRefDto,
  RenameConversationDto,
  SendMessageDto,
  StartDirectConversationDto,
} from './dto/messaging.dto';
import { ConversationParticipantEntity } from './entities/conversation-participant.entity';
import { ConversationEntity, ConversationKind } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import {
  directKeyFor,
  identityRef,
  MessagingAuditContext,
  MessagingIdentity,
  ParticipantRef,
  refKey,
} from './messaging.types';

const DEFAULT_MESSAGE_PAGE = 50;

type ParticipantView = {
  id: string;
  kind: 'user' | 'admin';
  participantId: string;
  name: string;
  email: string | null;
  audience: 'patient' | 'caregiver' | 'admin';
  isOwner: boolean;
  isYou: boolean;
};

type LastMessageRow = {
  conversation_id: string;
  id: string;
  body: string;
  sender_name: string;
  sender_user_id: string | null;
  sender_admin_id: string | null;
  created_at: Date;
};

@Injectable()
export class MessagingService {
  constructor(
    @InjectRepository(ConversationEntity)
    private readonly conversationRepository: Repository<ConversationEntity>,
    @InjectRepository(ConversationParticipantEntity)
    private readonly participantRepository: Repository<ConversationParticipantEntity>,
    @InjectRepository(MessageEntity)
    private readonly messageRepository: Repository<MessageEntity>,
    @InjectRepository(UserEntity)
    private readonly userRepository: Repository<UserEntity>,
    @InjectRepository(AdminUserEntity)
    private readonly adminUserRepository: Repository<AdminUserEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    @InjectRepository(ProfileRoleEntity)
    private readonly profileRoleRepository: Repository<ProfileRoleEntity>,
  ) {}

  // --- Conversations ------------------------------------------------------

  async listConversations(identity: MessagingIdentity) {
    const mine = await this.participantRepository.find({
      where: this.identityWhere(identity),
    });
    if (!mine.length) return { conversations: [] };

    const conversationIds = mine.map((row) => row.conversationId);
    const conversations = await this.conversationRepository.find({
      where: { id: In(conversationIds) },
      relations: { participants: { user: true, adminUser: true } },
    });

    const [lastMessages, unread] = await Promise.all([
      this.loadLastMessages(conversationIds),
      this.loadUnreadCounts(identity, mine),
    ]);

    const myRowByConversation = new Map(mine.map((row) => [row.conversationId, row]));

    const views = await Promise.all(
      conversations.map(async (conversation) => {
        const last = lastMessages.get(conversation.id) ?? null;
        const myRow = myRowByConversation.get(conversation.id) ?? null;
        return {
          ...(await this.toConversationView(conversation, identity)),
          unreadCount: unread.get(conversation.id) ?? 0,
          lastReadAt: myRow?.lastReadAt?.toISOString() ?? null,
          lastMessage: last
            ? {
                id: last.id,
                body: last.body,
                senderName: last.sender_name,
                createdAt: new Date(last.created_at).toISOString(),
                fromYou: this.rowIsFrom(last, identity),
              }
            : null,
        };
      }),
    );

    // Threads with traffic first, newest first; a thread nobody has written in yet sorts by
    // when it was opened so a freshly started conversation does not fall to the bottom.
    views.sort((a, b) => {
      const left = a.lastMessage?.createdAt ?? a.createdAt;
      const right = b.lastMessage?.createdAt ?? b.createdAt;
      return right.localeCompare(left);
    });

    return { conversations: views };
  }

  async getConversation(identity: MessagingIdentity, conversationId: string) {
    const { conversation } = await this.requireParticipant(identity, conversationId);
    return this.toConversationView(conversation, identity);
  }

  async startDirectConversation(
    identity: MessagingIdentity,
    dto: StartDirectConversationDto,
    context: MessagingAuditContext,
  ) {
    const target: ParticipantRef = { kind: dto.participant.kind, id: dto.participant.id };
    const me = identityRef(identity);

    if (refKey(target) === refKey(me)) {
      throw new BadRequestException('You cannot start a conversation with yourself.');
    }

    await this.requireKnownParticipant(target);
    await this.requireMayMessage(identity, target);

    const directKey = directKeyFor(me, target);
    const existing = await this.conversationRepository.findOne({
      where: { directKey },
      relations: { participants: { user: true, adminUser: true } },
    });

    let conversation = existing;
    if (!conversation) {
      try {
        conversation = await this.conversationRepository.save(
          this.conversationRepository.create({
            kind: ConversationKind.DIRECT,
            title: null,
            profileId: dto.profileId ?? null,
            directKey,
            createdByUserId: identity.kind === 'user' ? identity.id : null,
            createdByAdminId: identity.kind === 'admin' ? identity.id : null,
          }),
        );
        await this.participantRepository.save([
          this.participantRow(conversation.id, me, true),
          this.participantRow(conversation.id, target, false),
        ]);
      } catch (error) {
        // The unique index on `direct_key` is the arbiter. Another request got there first,
        // so read its thread back rather than reporting a failure for something that in
        // fact exists.
        const raced = await this.conversationRepository.findOne({
          where: { directKey },
          relations: { participants: { user: true, adminUser: true } },
        });
        if (!raced) throw error;
        conversation = raced;
      }

      await this.logAudit(identity, context, {
        action: 'start_conversation',
        resourceId: conversation.id,
        profileId: conversation.profileId,
        metadata: { kind: 'direct', with: refKey(target) },
      });
    }

    if (dto.body) {
      await this.sendMessage(identity, conversation.id, { body: dto.body }, context);
    }

    const fresh = await this.conversationRepository.findOne({
      where: { id: conversation.id },
      relations: { participants: { user: true, adminUser: true } },
    });
    return this.toConversationView(fresh ?? conversation, identity);
  }

  async createGroupConversation(
    identity: MessagingIdentity,
    dto: CreateGroupConversationDto,
    context: MessagingAuditContext,
  ) {
    const me = identityRef(identity);
    const targets = this.dedupeRefs(dto.participants).filter((ref) => refKey(ref) !== refKey(me));

    if (!targets.length) {
      throw new BadRequestException('Add at least one other person to the group.');
    }

    for (const target of targets) {
      await this.requireKnownParticipant(target);
      await this.requireMayMessage(identity, target);
    }

    const conversation = await this.conversationRepository.save(
      this.conversationRepository.create({
        kind: ConversationKind.GROUP,
        title: dto.title,
        profileId: dto.profileId ?? null,
        // Groups have no direct key: two groups with the same members are two different
        // groups, which is the opposite of what a direct thread needs.
        directKey: null,
        createdByUserId: identity.kind === 'user' ? identity.id : null,
        createdByAdminId: identity.kind === 'admin' ? identity.id : null,
      }),
    );

    await this.participantRepository.save([
      this.participantRow(conversation.id, me, true),
      ...targets.map((target) => this.participantRow(conversation.id, target, false)),
    ]);

    await this.logAudit(identity, context, {
      action: 'create_group_conversation',
      resourceId: conversation.id,
      profileId: conversation.profileId,
      metadata: { title: dto.title, participants: targets.map(refKey) },
    });

    if (dto.body) {
      await this.sendMessage(identity, conversation.id, { body: dto.body }, context);
    }

    const fresh = await this.conversationRepository.findOne({
      where: { id: conversation.id },
      relations: { participants: { user: true, adminUser: true } },
    });
    return this.toConversationView(fresh ?? conversation, identity);
  }

  async addParticipants(
    identity: MessagingIdentity,
    conversationId: string,
    dto: AddParticipantsDto,
    context: MessagingAuditContext,
  ) {
    const { conversation, participant } = await this.requireParticipant(identity, conversationId);
    this.requireGroup(conversation);
    this.requireOwnerOrAdmin(identity, participant);

    const existing = await this.participantRepository.find({ where: { conversationId } });
    const existingKeys = new Set(existing.map((row) => refKey(this.rowRef(row))));

    const additions = this.dedupeRefs(dto.participants).filter((ref) => !existingKeys.has(refKey(ref)));
    if (!additions.length) {
      throw new BadRequestException('Everyone selected is already in this group.');
    }

    for (const ref of additions) {
      await this.requireKnownParticipant(ref);
      await this.requireMayMessage(identity, ref);
    }

    await this.participantRepository.save(additions.map((ref) => this.participantRow(conversationId, ref, false)));

    await this.logAudit(identity, context, {
      action: 'add_conversation_participants',
      resourceId: conversationId,
      profileId: conversation.profileId,
      metadata: { added: additions.map(refKey) },
    });

    return this.getConversation(identity, conversationId);
  }

  async removeParticipant(
    identity: MessagingIdentity,
    conversationId: string,
    participantId: string,
    context: MessagingAuditContext,
  ) {
    const { conversation, participant } = await this.requireParticipant(identity, conversationId);
    this.requireGroup(conversation);

    const target = await this.participantRepository.findOne({ where: { id: participantId, conversationId } });
    if (!target) throw new NotFoundException('That person is not in this group.');

    // Leaving is always allowed. Removing someone else needs ownership, or admin standing.
    const removingSelf = target.id === participant.id;
    if (!removingSelf) this.requireOwnerOrAdmin(identity, participant);

    if (target.isOwner && !removingSelf) {
      throw new BadRequestException('The group owner cannot be removed.');
    }

    await this.participantRepository.delete({ id: target.id });

    await this.logAudit(identity, context, {
      action: removingSelf ? 'leave_conversation' : 'remove_conversation_participant',
      resourceId: conversationId,
      profileId: conversation.profileId,
      metadata: { removed: refKey(this.rowRef(target)) },
    });

    return { message: removingSelf ? 'You left the group.' : 'Removed from the group.' };
  }

  async renameConversation(
    identity: MessagingIdentity,
    conversationId: string,
    dto: RenameConversationDto,
    context: MessagingAuditContext,
  ) {
    const { conversation, participant } = await this.requireParticipant(identity, conversationId);
    this.requireGroup(conversation);
    this.requireOwnerOrAdmin(identity, participant);

    const previous = conversation.title;
    conversation.title = dto.title;
    await this.conversationRepository.save(conversation);

    await this.logAudit(identity, context, {
      action: 'rename_conversation',
      resourceId: conversationId,
      profileId: conversation.profileId,
      metadata: { from: previous, to: dto.title },
    });

    return this.getConversation(identity, conversationId);
  }

  // --- Messages -----------------------------------------------------------

  async listMessages(identity: MessagingIdentity, conversationId: string, query: ListMessagesQueryDto) {
    const { conversation, participant } = await this.requireParticipant(identity, conversationId);

    const limit = query.limit ?? DEFAULT_MESSAGE_PAGE;
    const builder = this.messageRepository
      .createQueryBuilder('message')
      .where('message.conversationId = :conversationId', { conversationId })
      .andWhere('message.deletedAt IS NULL');

    if (query.before) {
      // Paging by the cursor row's own timestamp rather than by offset, so messages
      // arriving mid-scroll cannot shift the window and duplicate a page.
      const cursor = await this.messageRepository.findOne({ where: { id: query.before, conversationId } });
      if (!cursor) throw new NotFoundException('That message is no longer in this conversation.');
      builder.andWhere('(message.createdAt, message.id) < (:cursorAt, :cursorId)', {
        cursorAt: cursor.createdAt,
        cursorId: cursor.id,
      });
    }

    const rows = await builder
      .orderBy('message.createdAt', 'DESC')
      .addOrderBy('message.id', 'DESC')
      .take(limit + 1)
      .getMany();

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    return {
      // Oldest first: the client renders a transcript, not a feed.
      messages: page.reverse().map((message) => this.toMessageView(message, identity)),
      hasMore,
      conversation: await this.toConversationView(conversation, identity),
      lastReadAt: participant.lastReadAt?.toISOString() ?? null,
    };
  }

  async sendMessage(
    identity: MessagingIdentity,
    conversationId: string,
    dto: SendMessageDto,
    context: MessagingAuditContext,
  ) {
    const { conversation, participant } = await this.requireParticipant(identity, conversationId);

    const message = await this.messageRepository.save(
      this.messageRepository.create({
        conversationId,
        senderUserId: identity.kind === 'user' ? identity.id : null,
        senderAdminId: identity.kind === 'admin' ? identity.id : null,
        senderName: identity.name || identity.email,
        body: dto.body,
      }),
    );

    conversation.lastMessageAt = message.createdAt;
    await this.conversationRepository.save(conversation);

    // Sending is reading: without this the sender's own message counts against them and
    // every thread they reply in shows an unread badge.
    participant.lastReadAt = message.createdAt;
    await this.participantRepository.save(participant);

    await this.logAudit(identity, context, {
      action: 'send_message',
      resourceId: message.id,
      profileId: conversation.profileId,
      // The body is deliberately not recorded. The audit trail answers who said something
      // to whom and when; copying message content into it would put the same private text
      // in a second place with different retention.
      metadata: { conversationId, length: dto.body.length },
    });

    return this.toMessageView(message, identity);
  }

  async deleteMessage(
    identity: MessagingIdentity,
    conversationId: string,
    messageId: string,
    context: MessagingAuditContext,
  ) {
    // Membership is checked before the message is looked up, so a non-participant probing
    // message ids learns nothing from the difference between "not found" and "not yours".
    const { conversation } = await this.requireParticipant(identity, conversationId);

    const message = await this.messageRepository.findOne({
      where: { id: messageId, conversationId, deletedAt: IsNull() },
    });
    if (!message) throw new NotFoundException('Message not found.');

    const isAuthor = this.rowIsFrom(
      { sender_user_id: message.senderUserId, sender_admin_id: message.senderAdminId },
      identity,
    );
    if (!isAuthor && identity.kind !== 'admin') {
      throw new ForbiddenException('You can only delete your own messages.');
    }

    message.deletedAt = new Date();
    await this.messageRepository.save(message);

    await this.logAudit(identity, context, {
      action: 'delete_message',
      resourceId: message.id,
      profileId: conversation.profileId,
      metadata: { conversationId: message.conversationId, byAuthor: isAuthor },
    });

    return { message: 'Message deleted.' };
  }

  async markRead(identity: MessagingIdentity, conversationId: string) {
    const { participant } = await this.requireParticipant(identity, conversationId);
    participant.lastReadAt = new Date();
    await this.participantRepository.save(participant);
    return { lastReadAt: participant.lastReadAt.toISOString() };
  }

  async getUnreadTotal(identity: MessagingIdentity) {
    const mine = await this.participantRepository.find({ where: this.identityWhere(identity) });
    if (!mine.length) return { count: 0 };
    const counts = await this.loadUnreadCounts(identity, mine);
    let count = 0;
    counts.forEach((value) => {
      count += value;
    });
    return { count };
  }

  // --- Directory ----------------------------------------------------------

  /**
   * Who this person is allowed to start a conversation with.
   *
   * An admin sees every account, because support has to be able to reach anyone. A
   * caregiver sees the people they already share a care circle with, plus admins — so the
   * directory is not a way to enumerate the platform's users.
   */
  async listDirectory(identity: MessagingIdentity, query: MessagingDirectoryQueryDto) {
    const search = query.search?.toLowerCase() ?? '';
    const wantsAudience = query.audience ?? null;

    const admins =
      wantsAudience && wantsAudience !== 'admin'
        ? []
        : await this.adminUserRepository.find({
            where: query.includeInactive && identity.kind === 'admin' ? {} : { isActive: true },
            select: { id: true, fullName: true, email: true, isActive: true },
            order: { fullName: 'ASC' },
          });

    const users = wantsAudience === 'admin' ? [] : await this.directoryUsers(identity, query);
    const audienceByUserId = await this.audienceByUserId(users.map((user) => user.id));

    const entries = [
      ...users.map((user) => ({
        kind: 'user' as const,
        id: user.id,
        name: user.fullName?.trim() || user.email,
        email: user.email,
        audience: audienceByUserId.get(user.id) ?? ('caregiver' as const),
        isActive: true,
      })),
      ...admins.map((admin) => ({
        kind: 'admin' as const,
        id: admin.id,
        name: admin.fullName,
        email: admin.email,
        audience: 'admin' as const,
        isActive: admin.isActive,
      })),
    ]
      .filter((entry) => entry.id !== identity.id || entry.kind !== identity.kind)
      .filter((entry) => (wantsAudience ? entry.audience === wantsAudience : true))
      .filter((entry) => (search ? `${entry.name} ${entry.email}`.toLowerCase().includes(search) : true));

    entries.sort((a, b) => a.name.localeCompare(b.name));
    return { entries };
  }

  private async directoryUsers(identity: MessagingIdentity, query: MessagingDirectoryQueryDto) {
    if (identity.kind === 'admin') {
      return this.userRepository.find({
        select: { id: true, fullName: true, email: true },
        order: { fullName: 'ASC' },
        take: 500,
      });
    }

    // Everyone reachable through a care circle this user is part of, in one pass: the
    // owners of profiles they can see, and the other active members of those profiles.
    const rows: { id: string; full_name: string | null; email: string }[] = await this.userRepository.query(
      `
      SELECT DISTINCT u."id", u."full_name", u."email"
      FROM "users" u
      WHERE u."deleted_at" IS NULL
        AND u."id" <> $1
        AND u."id" IN (
          SELECT p."owner_id"
          FROM "care_profiles" p
          LEFT JOIN "care_circle_members" m
            ON m."profile_id" = p."id" AND m."user_id" = $1 AND m."status" = 'active'
          WHERE p."deleted_at" IS NULL AND (p."owner_id" = $1 OR m."id" IS NOT NULL)
          UNION
          SELECT other."user_id"
          FROM "care_profiles" p
          LEFT JOIN "care_circle_members" mine
            ON mine."profile_id" = p."id" AND mine."user_id" = $1 AND mine."status" = 'active'
          JOIN "care_circle_members" other
            ON other."profile_id" = p."id" AND other."status" = 'active' AND other."user_id" IS NOT NULL
          WHERE p."deleted_at" IS NULL AND (p."owner_id" = $1 OR mine."id" IS NOT NULL)
        )
      ORDER BY u."full_name" ASC
      LIMIT 200
      `,
      [identity.id],
    );

    void query;
    return rows.map((row) => ({ id: row.id, fullName: row.full_name, email: row.email }));
  }

  /**
   * Labels an account as the person being cared for or as someone caring for others.
   *
   * Derived, not stored: the product has no user-level role column, and inventing one would
   * mean two sources of truth the moment someone starts managing a parent's profile
   * alongside their own. A self profile makes you a patient here; otherwise you are a
   * caregiver. Someone who is both is shown as a patient, because that is the label that
   * tells an admin whose records are involved.
   */
  private async audienceByUserId(userIds: string[]) {
    const map = new Map<string, 'patient' | 'caregiver'>();
    if (!userIds.length) return map;

    const rows: { owner_id: string }[] = await this.userRepository.query(
      `SELECT DISTINCT "owner_id" FROM "care_profiles" WHERE "deleted_at" IS NULL AND "is_self" = true AND "owner_id" = ANY($1)`,
      [userIds],
    );
    const selfOwners = new Set(rows.map((row) => row.owner_id));
    userIds.forEach((id) => map.set(id, selfOwners.has(id) ? 'patient' : 'caregiver'));
    return map;
  }

  // --- Access -------------------------------------------------------------

  private identityWhere(identity: MessagingIdentity) {
    return identity.kind === 'admin' ? { adminUserId: identity.id } : { userId: identity.id };
  }

  /**
   * Loads the thread and this person's membership of it, or reports it missing.
   *
   * Deliberately `NotFoundException` and not `ForbiddenException`: "you may not read this"
   * confirms the thread exists, and for a conversation between two named people that is
   * itself a disclosure.
   */
  private async requireParticipant(identity: MessagingIdentity, conversationId: string) {
    const participant = await this.participantRepository.findOne({
      where: { conversationId, ...this.identityWhere(identity) },
    });
    if (!participant) throw new NotFoundException('Conversation not found.');

    const conversation = await this.conversationRepository.findOne({
      where: { id: conversationId },
      relations: { participants: { user: true, adminUser: true } },
    });
    if (!conversation) throw new NotFoundException('Conversation not found.');

    return { conversation, participant };
  }

  private requireGroup(conversation: ConversationEntity) {
    if (conversation.kind !== ConversationKind.GROUP) {
      throw new BadRequestException('Only group conversations have members you can change.');
    }
  }

  private requireOwnerOrAdmin(identity: MessagingIdentity, participant: ConversationParticipantEntity) {
    if (participant.isOwner || identity.kind === 'admin') return;
    throw new ForbiddenException('Only the group owner can change who is in this group.');
  }

  private async requireKnownParticipant(ref: ParticipantRef) {
    if (ref.kind === 'admin') {
      const admin = await this.adminUserRepository.findOne({ where: { id: ref.id, isActive: true } });
      if (!admin) throw new NotFoundException('That admin account is not available.');
      return;
    }
    const user = await this.userRepository.findOne({ where: { id: ref.id } });
    if (!user) throw new NotFoundException('That account is not available.');
  }

  /**
   * Whether `identity` may open a thread with `target`.
   *
   * Admins may reach anyone — that is the point of the feature. A caregiver may reach an
   * admin (so support is contactable) and anyone they share a care circle with. Anything
   * else is refused, which stops the directory from doubling as a way to message strangers.
   */
  /**
   * Whether these two may hold a conversation at all.
   *
   * Sharing a care circle is the first condition and always was. The second is that the
   * sender's role on at least one of the profiles they share grants `messages.add`: it is the
   * only part of messaging that is genuinely decided per profile, which is why the matrix
   * offers Send and nothing else for this module. An owner of a shared profile always may.
   */
  private async requireMayMessage(identity: MessagingIdentity, target: ParticipantRef) {
    if (identity.kind === 'admin') return;
    if (target.kind === 'admin') return;

    const shared = await this.sharedCareProfiles(identity.id, target.id);
    if (shared.length === 0) {
      throw new ForbiddenException('You can only message people in a care circle you share.');
    }

    const roles = await this.profileRoleRepository.find({
      where: { profileId: In(shared.map((row) => row.profileId)) },
    });

    const mayMessage = shared.some(
      (row) =>
        row.ownerId === identity.id ||
        pickMemberRole(roles, row.profileId, { role: row.role, roleId: row.roleId }).permissions.includes(
          'messages.add',
        ),
    );

    if (!mayMessage) {
      throw new ForbiddenException('Your access to this care profile does not allow sending messages.');
    }
  }

  /**
   * The care profiles both users reach, with the first user's membership on each.
   *
   * This used to answer a plain yes/no. The role columns come back too so the caller can ask
   * the permission matrix rather than treating any shared circle as permission to message.
   */
  private async sharedCareProfiles(firstUserId: string, secondUserId: string) {
    const rows: Array<{ profile_id: string; owner_id: string; role: string | null; role_id: string | null }> =
      await this.userRepository.query(
        `
      SELECT p."id" AS profile_id, p."owner_id" AS owner_id, a."role" AS role, a."role_id" AS role_id
      FROM "care_profiles" p
      LEFT JOIN "care_circle_members" a
        ON a."profile_id" = p."id" AND a."user_id" = $1 AND a."status" = 'active'
      LEFT JOIN "care_circle_members" b
        ON b."profile_id" = p."id" AND b."user_id" = $2 AND b."status" = 'active'
      WHERE p."deleted_at" IS NULL
        AND (p."owner_id" = $1 OR a."id" IS NOT NULL)
        AND (p."owner_id" = $2 OR b."id" IS NOT NULL)
      `,
        [firstUserId, secondUserId],
      );

    return rows.map((row) => ({
      profileId: row.profile_id,
      ownerId: row.owner_id,
      role: row.role,
      roleId: row.role_id,
    }));
  }

  // --- Shaping ------------------------------------------------------------

  private participantRow(conversationId: string, ref: ParticipantRef, isOwner: boolean) {
    return this.participantRepository.create({
      conversationId,
      userId: ref.kind === 'user' ? ref.id : null,
      adminUserId: ref.kind === 'admin' ? ref.id : null,
      isOwner,
      // The creator has read everything in a thread that has nothing in it yet.
      lastReadAt: isOwner ? new Date() : null,
    });
  }

  private rowRef(row: ConversationParticipantEntity): ParticipantRef {
    return row.adminUserId ? { kind: 'admin', id: row.adminUserId } : { kind: 'user', id: row.userId as string };
  }

  private dedupeRefs(refs: ParticipantRefDto[]): ParticipantRef[] {
    const seen = new Map<string, ParticipantRef>();
    refs.forEach((ref) => seen.set(refKey(ref), { kind: ref.kind, id: ref.id }));
    return [...seen.values()];
  }

  private rowIsFrom(
    row: { sender_user_id?: string | null; sender_admin_id?: string | null },
    identity: MessagingIdentity,
  ) {
    return identity.kind === 'admin' ? row.sender_admin_id === identity.id : row.sender_user_id === identity.id;
  }

  private async toConversationView(conversation: ConversationEntity, identity: MessagingIdentity) {
    const participantRows = conversation.participants ?? [];
    const userIds = participantRows.filter((row) => row.userId).map((row) => row.userId as string);
    const audiences = await this.audienceByUserId(userIds);

    const participants: ParticipantView[] = participantRows.map((row) => {
      const ref = this.rowRef(row);
      const name = row.adminUser
        ? row.adminUser.fullName
        : row.user?.fullName?.trim() || row.user?.email || 'Former member';
      return {
        id: ref.id,
        kind: ref.kind,
        participantId: row.id,
        name,
        email: row.adminUser?.email ?? row.user?.email ?? null,
        audience: ref.kind === 'admin' ? 'admin' : (audiences.get(ref.id) ?? 'caregiver'),
        isOwner: row.isOwner,
        isYou: ref.kind === identity.kind && ref.id === identity.id,
      };
    });

    const others = participants.filter((participant) => !participant.isYou);

    return {
      id: conversation.id,
      kind: conversation.kind,
      // A direct thread is named by the person on the other end — storing a title would
      // mean storing it twice, once from each side's point of view.
      title:
        conversation.kind === ConversationKind.GROUP
          ? (conversation.title ?? 'Group conversation')
          : (others[0]?.name ?? 'Conversation'),
      profileId: conversation.profileId,
      participants,
      createdAt: conversation.createdAt.toISOString(),
      lastMessageAt: conversation.lastMessageAt?.toISOString() ?? null,
    };
  }

  private toMessageView(message: MessageEntity, identity: MessagingIdentity) {
    return {
      id: message.id,
      conversationId: message.conversationId,
      body: message.body,
      senderName: message.senderName,
      senderKind: message.senderAdminId ? ('admin' as const) : ('user' as const),
      senderId: message.senderAdminId ?? message.senderUserId,
      fromYou: this.rowIsFrom(
        { sender_user_id: message.senderUserId, sender_admin_id: message.senderAdminId },
        identity,
      ),
      createdAt: message.createdAt.toISOString(),
    };
  }

  /**
   * The newest surviving message in each thread, in one round trip.
   *
   * `DISTINCT ON` is Postgres-specific, which this project already is throughout its
   * migrations. The alternative — a query per conversation — turns opening the Messages
   * page into N+1 round trips for the one field every row in the list displays.
   */
  private async loadLastMessages(conversationIds: string[]) {
    if (!conversationIds.length) return new Map<string, LastMessageRow>();

    const rows: LastMessageRow[] = await this.messageRepository.query(
      `
      SELECT DISTINCT ON ("conversation_id")
        "conversation_id", "id", "body", "sender_name", "sender_user_id", "sender_admin_id", "created_at"
      FROM "messages"
      WHERE "conversation_id" = ANY($1) AND "deleted_at" IS NULL
      ORDER BY "conversation_id", "created_at" DESC, "id" DESC
      `,
      [conversationIds],
    );

    return new Map(rows.map((row) => [row.conversation_id, row]));
  }

  /**
   * Unread totals per thread for one person.
   *
   * Each participant row carries its own `last_read_at`, so the comparison has to happen
   * against that row rather than against a single timestamp — hence the join back to
   * `conversation_participants` instead of a simpler IN list.
   */
  private async loadUnreadCounts(identity: MessagingIdentity, mine: ConversationParticipantEntity[]) {
    const counts = new Map<string, number>();
    if (!mine.length) return counts;

    const senderColumn = identity.kind === 'admin' ? 'sender_admin_id' : 'sender_user_id';
    const rows: { conversation_id: string; count: string }[] = await this.messageRepository.query(
      `
      SELECT m."conversation_id", COUNT(*) AS count
      FROM "messages" m
      JOIN "conversation_participants" p ON p."conversation_id" = m."conversation_id"
      WHERE p."id" = ANY($1)
        AND m."deleted_at" IS NULL
        AND (p."last_read_at" IS NULL OR m."created_at" > p."last_read_at")
        AND (m."${senderColumn}" IS NULL OR m."${senderColumn}" <> $2)
      GROUP BY m."conversation_id"
      `,
      [mine.map((row) => row.id), identity.id],
    );

    rows.forEach((row) => counts.set(row.conversation_id, Number(row.count)));
    return counts;
  }

  private async logAudit(
    identity: MessagingIdentity,
    context: MessagingAuditContext,
    payload: { action: string; resourceId: string | null; profileId: string | null; metadata: Record<string, unknown> },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: identity.kind === 'user' ? identity.id : null,
        adminUserId: identity.kind === 'admin' ? identity.id : null,
        userEmail: identity.email,
        userName: identity.name || identity.email,
        action: payload.action,
        resourceType: 'conversation',
        resourceId: payload.resourceId,
        profileId: payload.profileId,
        ipAddress: context.ipAddress,
        userAgent: context.userAgent,
        metadata: payload.metadata,
      }),
    );
  }
}
