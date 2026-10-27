import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { AdminUserEntity } from '../admin-access/entities/admin-user.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { UserEntity } from '../users/entities/user.entity';
import { ConversationParticipantEntity } from './entities/conversation-participant.entity';
import { ConversationEntity, ConversationKind } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { MessagingService } from './messaging.service';
import { directKeyFor, MessagingIdentity } from './messaging.types';

const context = { ipAddress: null, userAgent: null };

const caregiver: MessagingIdentity = { kind: 'user', id: 'user-1', name: 'Dana', email: 'dana@example.com' };
const stranger: MessagingIdentity = { kind: 'user', id: 'user-9', name: 'Nobody', email: 'nobody@example.com' };
const admin: MessagingIdentity = { kind: 'admin', id: 'admin-1', name: 'Support', email: 'support@welluna.com' };

describe('directKeyFor', () => {
  /**
   * The one invariant that decides whether two people end up in the same thread. If the key
   * depended on who pressed the button first, A messaging B and B messaging A would create
   * two threads, each holding half of the conversation, and neither side would see the
   * other's replies.
   */
  it('is the same whichever side starts the thread', () => {
    const forward = directKeyFor({ kind: 'user', id: 'a' }, { kind: 'admin', id: 'b' });
    const backward = directKeyFor({ kind: 'admin', id: 'b' }, { kind: 'user', id: 'a' });
    expect(forward).toBe(backward);
  });

  it('separates an admin from a user that happens to share its id', () => {
    // The two identity tables have independent uuid spaces. Nothing stops the same uuid
    // existing in both, and a key built from the bare id would merge those two people.
    expect(directKeyFor({ kind: 'user', id: 'same' }, { kind: 'user', id: 'other' })).not.toBe(
      directKeyFor({ kind: 'admin', id: 'same' }, { kind: 'user', id: 'other' }),
    );
  });
});

/**
 * One care profile both people reach, with the sender's membership on it.
 *
 * Sharing a circle is no longer the whole answer: the sender's role has to grant
 * `messages.add`, and caregiver does.
 */
function sharedProfileRow(overrides: Record<string, unknown> = {}) {
  return { profile_id: 'profile-1', owner_id: 'owner-1', role: 'caregiver', role_id: null, ...overrides };
}

describe('MessagingService', () => {
  let service: MessagingService;
  let participants: { findOne: jest.Mock; find: jest.Mock; save: jest.Mock; create: jest.Mock; delete: jest.Mock };
  let conversations: { findOne: jest.Mock; find: jest.Mock; save: jest.Mock; create: jest.Mock };
  let messages: { findOne: jest.Mock; save: jest.Mock; create: jest.Mock; query: jest.Mock; createQueryBuilder: jest.Mock };
  let users: { findOne: jest.Mock; find: jest.Mock; query: jest.Mock };
  let admins: { findOne: jest.Mock; find: jest.Mock };

  beforeEach(async () => {
    participants = {
      findOne: jest.fn(),
      find: jest.fn(async () => []),
      save: jest.fn(async (value) => value),
      create: jest.fn((value) => value),
      delete: jest.fn(),
    };
    conversations = {
      findOne: jest.fn(),
      find: jest.fn(async () => []),
      save: jest.fn(async (value) => ({ id: 'conv-new', createdAt: new Date(), ...value })),
      create: jest.fn((value) => value),
    };
    messages = {
      findOne: jest.fn(),
      save: jest.fn(async (value) => ({ createdAt: new Date(), ...value })),
      create: jest.fn((value) => value),
      query: jest.fn(async () => []),
      createQueryBuilder: jest.fn(),
    };
    users = { findOne: jest.fn(async () => ({ id: 'user-2' })), find: jest.fn(async () => []), query: jest.fn(async () => []) };
    admins = { findOne: jest.fn(async () => ({ id: 'admin-1', isActive: true })), find: jest.fn(async () => []) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        MessagingService,
        { provide: getRepositoryToken(ConversationEntity), useValue: conversations },
        { provide: getRepositoryToken(ConversationParticipantEntity), useValue: participants },
        { provide: getRepositoryToken(MessageEntity), useValue: messages },
        { provide: getRepositoryToken(UserEntity), useValue: users },
        { provide: getRepositoryToken(AdminUserEntity), useValue: admins },
        { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: jest.fn() } },
        // No stored roles: every member resolves through their legacy enum to the built-in
        // role of the same name, which is the ordinary case.
        { provide: getRepositoryToken(ProfileRoleEntity), useValue: { find: jest.fn(async () => []) } },
      ],
    }).compile();

    service = moduleRef.get(MessagingService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('access', () => {
    it('reports a thread you are not in as missing, not as forbidden', async () => {
      participants.findOne.mockResolvedValue(null);
      conversations.findOne.mockResolvedValue({ id: 'conv-1', kind: ConversationKind.DIRECT, participants: [] });

      // "You may not read this" would confirm the thread exists. For a conversation between
      // two named people, that is itself a disclosure.
      await expect(service.markRead(stranger, 'conv-1')).rejects.toBeInstanceOf(NotFoundException);
    });

    it('refuses a caregiver messaging someone outside every circle they share', async () => {
      // No shared-profile row comes back, so the two have no care relationship.
      users.query.mockResolvedValue([]);

      await expect(
        service.startDirectConversation(
          caregiver,
          { participant: { kind: 'user', id: 'user-2' } },
          context,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(conversations.save).not.toHaveBeenCalled();
    });

    it('lets a caregiver message someone in a circle they share', async () => {
      users.query.mockResolvedValue([sharedProfileRow()]);
      conversations.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: 'conv-new', kind: ConversationKind.DIRECT, participants: [], createdAt: new Date() });

      await service.startDirectConversation(caregiver, { participant: { kind: 'user', id: 'user-2' } }, context);

      expect(conversations.save).toHaveBeenCalled();
    });

    it('lets a caregiver reach an admin without sharing a circle', async () => {
      // Support has to be contactable. The circle rule would otherwise make the one
      // conversation every user might need the one they cannot start.
      users.query.mockResolvedValue([]);
      conversations.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: 'conv-new', kind: ConversationKind.DIRECT, participants: [], createdAt: new Date() });

      await service.startDirectConversation(caregiver, { participant: { kind: 'admin', id: 'admin-1' } }, context);

      expect(conversations.save).toHaveBeenCalled();
      expect(users.query).not.toHaveBeenCalledWith(expect.stringContaining('care_circle_members'), expect.anything());
    });

    it('lets an admin reach any account', async () => {
      users.query.mockResolvedValue([]);
      conversations.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: 'conv-new', kind: ConversationKind.DIRECT, participants: [], createdAt: new Date() });

      await service.startDirectConversation(admin, { participant: { kind: 'user', id: 'user-2' } }, context);

      expect(conversations.save).toHaveBeenCalled();
    });

    it('refuses someone whose role on every shared profile has had Send taken away', async () => {
      // Sharing a circle is necessary but not sufficient. An owner who removes Send from a
      // role expects that to hold, which is the only part of messaging decided per profile.
      users.query.mockResolvedValue([sharedProfileRow({ role: 'no-such-role' })]);

      await expect(
        service.startDirectConversation(caregiver, { participant: { kind: 'user', id: 'user-2' } }, context),
      ).rejects.toThrow(/does not allow sending messages/i);
      expect(conversations.save).not.toHaveBeenCalled();
    });

    it('lets the owner of a shared profile message regardless of any role', async () => {
      users.query.mockResolvedValue([sharedProfileRow({ owner_id: caregiver.id, role: null })]);
      conversations.findOne
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: 'conv-new', kind: ConversationKind.DIRECT, participants: [], createdAt: new Date() });

      await service.startDirectConversation(caregiver, { participant: { kind: 'user', id: 'user-2' } }, context);

      expect(conversations.save).toHaveBeenCalled();
    });

    it('refuses a conversation with yourself', async () => {
      await expect(
        service.startDirectConversation(caregiver, { participant: { kind: 'user', id: caregiver.id } }, context),
      ).rejects.toThrow(/yourself/i);
    });
  });

  describe('starting a direct thread', () => {
    it('reuses the existing thread instead of opening a second one', async () => {
      const existing = { id: 'conv-1', kind: ConversationKind.DIRECT, participants: [], createdAt: new Date() };
      users.query.mockResolvedValue([sharedProfileRow()]);
      conversations.findOne.mockResolvedValue(existing);

      const result = await service.startDirectConversation(
        caregiver,
        { participant: { kind: 'user', id: 'user-2' } },
        context,
      );

      expect(result.id).toBe('conv-1');
      expect(conversations.save).not.toHaveBeenCalled();
    });

    it('recovers the winner of a race rather than failing the loser', async () => {
      users.query.mockResolvedValue([sharedProfileRow()]);
      const winner = { id: 'conv-winner', kind: ConversationKind.DIRECT, participants: [], createdAt: new Date() };
      conversations.findOne
        .mockResolvedValueOnce(null) // first look: nothing there yet
        .mockResolvedValueOnce(winner) // after the unique-index violation
        .mockResolvedValue(winner);
      conversations.save.mockRejectedValueOnce(new Error('duplicate key value violates unique constraint'));

      const result = await service.startDirectConversation(
        caregiver,
        { participant: { kind: 'user', id: 'user-2' } },
        context,
      );

      expect(result.id).toBe('conv-winner');
    });
  });

  describe('sending', () => {
    it('marks the thread read for the sender', async () => {
      const participant = { id: 'p-1', conversationId: 'conv-1', userId: caregiver.id, lastReadAt: null };
      participants.findOne.mockResolvedValue(participant);
      conversations.findOne.mockResolvedValue({
        id: 'conv-1',
        kind: ConversationKind.DIRECT,
        profileId: null,
        participants: [],
        createdAt: new Date(),
      });

      await service.sendMessage(caregiver, 'conv-1', { body: 'On my way' }, context);

      // Without this the sender's own message counts against them and every thread they
      // reply in wears an unread badge.
      expect(participant.lastReadAt).toBeInstanceOf(Date);
    });

    it('keeps the message body out of the audit trail', async () => {
      const auditSave = jest.fn();
      const moduleRef = await Test.createTestingModule({
        providers: [
          MessagingService,
          { provide: getRepositoryToken(ConversationEntity), useValue: conversations },
          { provide: getRepositoryToken(ConversationParticipantEntity), useValue: participants },
          { provide: getRepositoryToken(MessageEntity), useValue: messages },
          { provide: getRepositoryToken(UserEntity), useValue: users },
          { provide: getRepositoryToken(AdminUserEntity), useValue: admins },
          { provide: getRepositoryToken(AuditLogEntity), useValue: { create: jest.fn((v) => v), save: auditSave } },
          { provide: getRepositoryToken(ProfileRoleEntity), useValue: { find: jest.fn(async () => []) } },
        ],
      }).compile();
      const isolated = moduleRef.get(MessagingService);

      participants.findOne.mockResolvedValue({ id: 'p-1', conversationId: 'conv-1', userId: caregiver.id, lastReadAt: null });
      conversations.findOne.mockResolvedValue({
        id: 'conv-1',
        kind: ConversationKind.DIRECT,
        profileId: null,
        participants: [],
        createdAt: new Date(),
      });

      await isolated.sendMessage(caregiver, 'conv-1', { body: 'Her blood sugar was 180 this morning' }, context);

      // The trail answers who said something to whom and when. Copying the text into it
      // would put the same private content in a second place with different retention.
      const logged = JSON.stringify(auditSave.mock.calls[0]?.[0] ?? {});
      expect(logged).not.toContain('blood sugar');
      expect(logged).toContain('send_message');
    });
  });

  describe('group membership', () => {
    it('refuses a plain member changing who is in the group', async () => {
      participants.findOne.mockResolvedValue({ id: 'p-2', conversationId: 'conv-1', userId: caregiver.id, isOwner: false });
      conversations.findOne.mockResolvedValue({
        id: 'conv-1',
        kind: ConversationKind.GROUP,
        title: 'Weekend cover',
        profileId: null,
        participants: [],
        createdAt: new Date(),
      });

      await expect(
        service.addParticipants(caregiver, 'conv-1', { participants: [{ kind: 'user', id: 'user-3' }] }, context),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('lets a member remove themselves', async () => {
      const mine = { id: 'p-2', conversationId: 'conv-1', userId: caregiver.id, isOwner: false };
      participants.findOne.mockResolvedValueOnce(mine).mockResolvedValueOnce(mine);
      conversations.findOne.mockResolvedValue({
        id: 'conv-1',
        kind: ConversationKind.GROUP,
        title: 'Weekend cover',
        profileId: null,
        participants: [],
        createdAt: new Date(),
      });

      // Leaving is not an act of moderation. Requiring ownership to leave would trap people
      // in a thread they were added to without being asked.
      await expect(service.removeParticipant(caregiver, 'conv-1', 'p-2', context)).resolves.toEqual({
        message: 'You left the group.',
      });
      expect(participants.delete).toHaveBeenCalledWith({ id: 'p-2' });
    });

    it('refuses to change membership of a direct thread', async () => {
      participants.findOne.mockResolvedValue({ id: 'p-1', conversationId: 'conv-1', userId: caregiver.id, isOwner: true });
      conversations.findOne.mockResolvedValue({
        id: 'conv-1',
        kind: ConversationKind.DIRECT,
        profileId: null,
        participants: [],
        createdAt: new Date(),
      });

      // A two-person thread with a third person added is a different conversation, and the
      // direct key would no longer describe it.
      await expect(
        service.addParticipants(caregiver, 'conv-1', { participants: [{ kind: 'user', id: 'user-3' }] }, context),
      ).rejects.toThrow(/group conversations/i);
    });
  });
});
