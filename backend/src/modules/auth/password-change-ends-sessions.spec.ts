import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PasswordService } from './services/password.service';
import { AuthSessionService } from './services/auth-session.service';
import { MfaService } from './services/mfa.service';
import { EmailService } from '../notifications/email.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsersService } from '../users/users.service';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';

/**
 * Changing the password ends every session that existed before it.
 *
 * `resetPassword` has done this since it was written. `changePassword` -- the one in
 * settings -- updated the hash, sent an email, and left every other session alive, so
 * somebody who changed their password *because* they thought another person was in the
 * account left that person signed in. The checklist asks for both; these hold both.
 */
describe('changing the password', () => {
  let service: AuthService;
  let users: Record<string, jest.Mock>;
  let session: Record<string, jest.Mock>;
  let email: Record<string, jest.Mock>;

  const account = {
    id: 'user-1',
    email: 'carer@example.com',
    fullName: 'Dana',
    passwordHash: 'stored-hash',
    emailVerified: true,
  };

  beforeEach(async () => {
    process.env.FRONTEND_URL = 'http://localhost:3000';

    users = {
      requireById: jest.fn().mockResolvedValue(account),
      updatePassword: jest.fn().mockResolvedValue(undefined),
      updateCredentialsTimestamp: jest.fn().mockResolvedValue(undefined),
    };
    session = {
      revokeAllUserSessions: jest.fn().mockResolvedValue(undefined),
      issueSession: jest.fn().mockResolvedValue({
        accessToken: 'new-access',
        refreshToken: 'new-refresh',
        accessExpiresAt: new Date(Date.now() + 900_000),
        refreshExpiresAt: new Date(Date.now() + 604_800_000),
      }),
    };
    email = { sendPasswordChangedEmail: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        {
          provide: PasswordService,
          useValue: {
            // The current password matches; the new one does not match the stored hash.
            compare: jest.fn(async (candidate: string) => candidate === 'CurrentPass!123'),
            hash: jest.fn().mockResolvedValue('new-hash'),
            hashToken: (value: string) => `hash:${value}`,
          },
        },
        { provide: AuthSessionService, useValue: session },
        { provide: MfaService, useValue: {} },
        { provide: EmailService, useValue: email },
        { provide: SubscriptionsService, useValue: { startTrial: jest.fn() } },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { findOne: jest.fn().mockResolvedValue(null) } },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  afterEach(() => jest.clearAllMocks());

  it('revokes every session on the account', async () => {
    await service.changePassword('user-1', 'CurrentPass!123', 'BrandNewPass!456');

    expect(session.revokeAllUserSessions).toHaveBeenCalledWith('user-1');
  });

  it('moves the credentials timestamp, so tokens minted earlier are stale', async () => {
    await service.changePassword('user-1', 'CurrentPass!123', 'BrandNewPass!456');

    expect(users.updateCredentialsTimestamp).toHaveBeenCalledWith('user-1');
  });

  it('hands the browser that changed it a fresh session', async () => {
    const result = await service.changePassword('user-1', 'CurrentPass!123', 'BrandNewPass!456');

    expect(session.issueSession).toHaveBeenCalledTimes(1);
    expect(result.tokens?.accessToken).toBe('new-access');
    expect(result.authenticated).toBe(true);
  });

  it('says so, so the person knows their other devices were signed out', async () => {
    const result = await service.changePassword('user-1', 'CurrentPass!123', 'BrandNewPass!456');

    expect(result.message).toMatch(/signed out/i);
  });

  it('changes nothing when the current password is wrong', async () => {
    await expect(service.changePassword('user-1', 'WrongPass!123', 'BrandNewPass!456')).rejects.toThrow(
      UnauthorizedException,
    );

    expect(users.updatePassword).not.toHaveBeenCalled();
    expect(session.revokeAllUserSessions).not.toHaveBeenCalled();
  });
});
