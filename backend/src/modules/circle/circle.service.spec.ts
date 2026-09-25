import { BadRequestException, NotFoundException } from '@nestjs/common';
import { AuthSessionUser } from '../auth/auth.types';
import { CircleMemberRole, CircleMemberStatus } from '../shared/enums/domain.enums';
import { CircleService } from './circle.service';

const context = {
  userId: 'user-invited',
  userEmail: 'care@example.com',
  userFullName: 'Care User',
  ipAddress: '127.0.0.1',
  userAgent: 'jest',
};

function createMember(overrides: Record<string, unknown> = {}) {
  return {
    id: 'member-1',
    profileId: 'profile-1',
    userId: null,
    email: 'care@example.com',
    fullName: 'Care User',
    role: CircleMemberRole.VIEWER,
    status: CircleMemberStatus.PENDING,
    inviteToken: 'invite-token',
    inviteGroupToken: 'group-token',
    inviteExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
    inviteAccepted: false,
    inviteAcceptedAt: null,
    profile: { id: 'profile-1', fullName: 'Alice Ewing' },
    createdAt: new Date('2026-07-01T00:00:00.000Z'),
    updatedAt: new Date('2026-07-01T00:00:00.000Z'),
    ...overrides,
  };
}

function createService(circleRepositoryOverrides: Record<string, jest.Mock> = {}) {
  const circleRepository = {
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn(async (member) => ({
      ...member,
      updatedAt: member.updatedAt ?? new Date('2026-07-01T00:00:00.000Z'),
    })),
    ...circleRepositoryOverrides,
  };
  const auditLogRepository = {
    create: jest.fn((entry) => entry),
    save: jest.fn(async (entry) => entry),
  };
  const usersService = {
    findByEmail: jest.fn(),
    updatePreferences: jest.fn(),
  };

  const service = new CircleService(
    circleRepository as never,
    auditLogRepository as never,
    { requireAccessibleProfileEntity: jest.fn(), requireWritableProfileEntity: jest.fn() } as never,
    {} as never,
    usersService as never,
    { revokeAllUserSessions: jest.fn() } as never,
    // Plan limits are covered in entitlements.service.spec.ts; never block here.
    { assertCanAddCircleMember: jest.fn() } as never,
  );

  return { service, circleRepository, auditLogRepository, usersService };
}

describe('CircleService invitation acceptance', () => {
  beforeEach(() => {
    process.env.FRONTEND_URL = 'http://localhost:3000';
  });

  const user = {
    id: 'user-invited',
    email: 'Care@Example.com',
    fullName: 'Care User',
  } as AuthSessionUser;

  it('rejects an empty invite token', async () => {
    const { service } = createService();

    await expect(service.acceptInvite(user, { token: '   ' }, context)).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects an unknown invite token', async () => {
    const { service, circleRepository } = createService({
      findOne: jest.fn(async () => null),
    });

    await expect(service.acceptInvite(user, { token: 'missing-token' }, context)).rejects.toBeInstanceOf(NotFoundException);
    expect(circleRepository.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ inviteToken: 'missing-token' }),
      }),
    );
  });

  it('rejects a signed-in user whose email does not match the invite email', async () => {
    const { service, circleRepository } = createService({
      findOne: jest.fn(async () => createMember({ email: 'other@example.com' })),
    });

    await expect(service.acceptInvite(user, { token: 'invite-token' }, context)).rejects.toThrow(
      'This invitation was sent to a different email address. Please sign in with the invited email.',
    );
    expect(circleRepository.save).not.toHaveBeenCalled();
  });

  it('accepts every pending member in an invite group and marks onboarding completed', async () => {
    const firstMember = createMember({ id: 'member-1', profileId: 'profile-1' });
    const secondMember = createMember({ id: 'member-2', profileId: 'profile-2', inviteToken: null });
    const { service, circleRepository, usersService, auditLogRepository } = createService({
      findOne: jest.fn(async () => firstMember),
      find: jest.fn(async () => [firstMember, secondMember]),
    });
    usersService.findByEmail.mockResolvedValue({
      id: 'user-invited',
      email: 'care@example.com',
      fullName: 'Care User',
    });

    const result = await service.acceptInvite(user, { token: 'invite-token' }, context);

    expect(result.message).toBe('Invitation accepted. You now have access to 2 care profiles.');
    expect(circleRepository.save).toHaveBeenCalledTimes(2);
    expect(circleRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'member-1',
        userId: 'user-invited',
        email: 'care@example.com',
        status: CircleMemberStatus.ACTIVE,
        inviteAccepted: true,
        inviteToken: null,
        inviteGroupToken: null,
        inviteExpiresAt: null,
      }),
    );
    expect(circleRepository.save).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'member-2',
        userId: 'user-invited',
        email: 'care@example.com',
        status: CircleMemberStatus.ACTIVE,
        inviteAccepted: true,
        inviteToken: null,
        inviteGroupToken: null,
        inviteExpiresAt: null,
      }),
    );
    expect(usersService.updatePreferences).toHaveBeenCalledWith('user-invited', { onboardingCompleted: true });
    expect(auditLogRepository.save).toHaveBeenCalledTimes(2);
  });
});
