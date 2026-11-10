import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { EmailService } from '../notifications/email.service';
import { UsersService } from '../users/users.service';
import { SecurityTokenPurpose } from '../users/entities/user.enums';
import { AuthService } from './auth.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuthSessionService } from './services/auth-session.service';
import { MfaService } from './services/mfa.service';
import { PasswordService } from './services/password.service';

/**
 * Changing the login email.
 *
 * The login email is the account's recovery path, so the properties worth pinning are the
 * ones that stop it becoming a takeover: the password is required, the code goes to the
 * address being claimed rather than the one on file, and the address that is applied comes
 * from the stored token rather than from the request.
 *
 * Runs against the real `AuthService` with its collaborators mocked, so what is asserted is
 * what ships.
 */
describe('AuthService email change', () => {
  let service: AuthService;
  let users: {
    requireById: jest.Mock;
    findByEmail: jest.Mock;
    createSecurityToken: jest.Mock;
    findSecurityToken: jest.Mock;
    consumeSecurityToken: jest.Mock;
    updateEmailAddress: jest.Mock;
  };
  let email: { sendEmailChangeVerificationEmail: jest.Mock; sendEmailChangedNoticeEmail: jest.Mock };

  const account = {
    id: 'user-1',
    email: 'old@example.com',
    fullName: 'Alex Morgan',
    passwordHash: 'stored-hash',
    emailVerified: true,
    mfaEnabled: false,
    isAdmin: false,
    plan: 'solo',
    preferences: null,
    guideProgress: null,
    credentialsUpdatedAt: new Date('2026-01-01T00:00:00Z'),
  };

  beforeEach(async () => {
    process.env.FRONTEND_URL = 'https://staging.getwelluna.com';

    users = {
      requireById: jest.fn(async () => account),
      findByEmail: jest.fn(async () => null),
      createSecurityToken: jest.fn(),
      findSecurityToken: jest.fn(),
      consumeSecurityToken: jest.fn(),
      updateEmailAddress: jest.fn(),
    };
    email = {
      sendEmailChangeVerificationEmail: jest.fn(),
      sendEmailChangedNoticeEmail: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        {
          provide: PasswordService,
          useValue: {
            hashToken: (value: string) => `hash:${value}`,
            compare: jest.fn(async (plain: string) => plain === 'correct-password'),
          },
        },
        { provide: AuthSessionService, useValue: {} },
        { provide: MfaService, useValue: {} },
        { provide: EmailService, useValue: email },
        // Registration starts a trial through this; the flows under test never reach it.
        { provide: SubscriptionsService, useValue: { startTrial: jest.fn() } },
        // Registration reads one care circle row to apply an invitation's email lock.
        // Nothing here registers from an invitation, so an empty repository will do.
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { findOne: jest.fn().mockResolvedValue(null) } },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('requesting', () => {
    it('refuses without the current password', async () => {
      await expect(service.requestEmailChange('user-1', 'new@example.com', 'wrong')).rejects.toBeInstanceOf(
        UnauthorizedException,
      );

      // Nothing is issued, so a wrong guess cannot be used to send mail at an address.
      expect(users.createSecurityToken).not.toHaveBeenCalled();
      expect(email.sendEmailChangeVerificationEmail).not.toHaveBeenCalled();
    });

    it('sends the code to the new address, not the one on file', async () => {
      await service.requestEmailChange('user-1', 'new@example.com', 'correct-password');

      // The point of the code is to prove the requester can read mail at the new address.
      // Sending it to the current one would prove nothing about the new one.
      expect(email.sendEmailChangeVerificationEmail).toHaveBeenCalledWith(
        'new@example.com',
        'Alex Morgan',
        expect.stringMatching(/^\d{6}$/),
        'old@example.com',
      );
    });

    it('does not touch the account until the code comes back', async () => {
      await service.requestEmailChange('user-1', 'new@example.com', 'correct-password');

      expect(users.updateEmailAddress).not.toHaveBeenCalled();
      expect(users.createSecurityToken).toHaveBeenCalledWith(
        'user-1',
        SecurityTokenPurpose.EMAIL_CHANGE,
        expect.any(String),
        expect.any(Date),
        expect.objectContaining({ newEmail: 'new@example.com', previousEmail: 'old@example.com' }),
      );
    });

    it('normalizes the address so case cannot create a second account', async () => {
      await service.requestEmailChange('user-1', '  NEW@Example.COM ', 'correct-password');

      expect(email.sendEmailChangeVerificationEmail).toHaveBeenCalledWith(
        'new@example.com',
        expect.anything(),
        expect.anything(),
        expect.anything(),
      );
    });

    it('rejects the address already on the account', async () => {
      await expect(
        service.requestEmailChange('user-1', 'OLD@example.com', 'correct-password'),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('does not reveal whether an address already has an account', async () => {
      users.findByEmail.mockResolvedValue({ id: 'someone-else' });

      await expect(
        service.requestEmailChange('user-1', 'taken@example.com', 'correct-password'),
      ).rejects.toThrow(/could not start a change/i);
    });
  });

  describe('confirming', () => {
    const validToken = {
      id: 'token-1',
      expiresAt: new Date(Date.now() + 60_000),
      metadata: { newEmail: 'new@example.com', previousEmail: 'old@example.com' },
    };

    it('applies the address from the token, not from the request', async () => {
      users.findSecurityToken.mockResolvedValue(validToken);

      await service.confirmEmailChange('user-1', '123456');

      // Only the code is sent on confirm. Were the address taken from the body, a code
      // issued for one address could be redeemed against another.
      expect(users.updateEmailAddress).toHaveBeenCalledWith('user-1', 'new@example.com');
    });

    it('consumes the token so a code cannot be replayed', async () => {
      users.findSecurityToken.mockResolvedValue(validToken);

      await service.confirmEmailChange('user-1', '123456');

      expect(users.consumeSecurityToken).toHaveBeenCalledWith('token-1');
    });

    it('tells the old address the login email moved', async () => {
      users.findSecurityToken.mockResolvedValue(validToken);

      await service.confirmEmailChange('user-1', '123456');

      // The only notice the real owner gets if somebody changed this from their session.
      expect(email.sendEmailChangedNoticeEmail).toHaveBeenCalledWith(
        'old@example.com',
        'Alex Morgan',
        'new@example.com',
      );
    });

    it('rejects an expired code', async () => {
      users.findSecurityToken.mockResolvedValue({ ...validToken, expiresAt: new Date(Date.now() - 1000) });

      await expect(service.confirmEmailChange('user-1', '123456')).rejects.toBeInstanceOf(BadRequestException);
      expect(users.updateEmailAddress).not.toHaveBeenCalled();
    });

    it('rejects an unknown code', async () => {
      users.findSecurityToken.mockResolvedValue(null);

      await expect(service.confirmEmailChange('user-1', '000000')).rejects.toBeInstanceOf(BadRequestException);
      expect(users.updateEmailAddress).not.toHaveBeenCalled();
    });

    it('refuses if the address was taken while the code was in flight', async () => {
      users.findSecurityToken.mockResolvedValue(validToken);
      users.findByEmail.mockResolvedValue({ id: 'someone-else' });

      await expect(service.confirmEmailChange('user-1', '123456')).rejects.toBeInstanceOf(BadRequestException);
      expect(users.updateEmailAddress).not.toHaveBeenCalled();
    });
  });
});
