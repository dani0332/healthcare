import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { EmailService } from '../notifications/email.service';
import { UsersService } from '../users/users.service';
import { AuthService } from './auth.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { AuthSessionService } from './services/auth-session.service';
import { MfaService } from './services/mfa.service';
import { PasswordService } from './services/password.service';

const GENERIC = 'If that account still needs verifying, a new code has been sent.';

/**
 * The resend-verification endpoint, and the two properties that decide whether it is safe
 * to expose without a session.
 *
 * It takes an email address and nothing else — a verification code is matched by its own
 * hash, so at that point in the flow nothing identifies the account. That makes the reply
 * the only thing standing between this route and an address-enumeration oracle, and the
 * cooldown the only thing standing between it and a way to send mail at someone.
 *
 * Runs against the real `AuthService` with its five collaborators mocked, so the behaviour
 * asserted here is the behaviour that ships.
 */
describe('AuthService.resendEmailVerification', () => {
  let service: AuthService;
  let users: {
    findByEmail: jest.Mock;
    findLatestSecurityToken: jest.Mock;
    createSecurityToken: jest.Mock;
  };
  let email: { sendVerificationEmail: jest.Mock };

  beforeEach(async () => {
    process.env.FRONTEND_URL = 'http://localhost:3000';

    users = {
      findByEmail: jest.fn(async () => null),
      findLatestSecurityToken: jest.fn(async () => null),
      createSecurityToken: jest.fn(),
    };
    email = { sendVerificationEmail: jest.fn() };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: PasswordService, useValue: { hashToken: (value: string) => `hash:${value}` } },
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

  function unverifiedUser() {
    return { id: 'user-1', email: 'carer@example.com', fullName: 'Dana', emailVerified: false };
  }

  it('sends a new code for an unverified account', async () => {
    users.findByEmail.mockResolvedValue(unverifiedUser());

    const result = await service.resendEmailVerification('carer@example.com');

    expect(email.sendVerificationEmail).toHaveBeenCalledWith(
      'carer@example.com',
      'Dana',
      expect.stringMatching(/^\d{6}$/),
      expect.any(String),
    );
    expect(result.message).toBe(GENERIC);
  });

  it('says the same thing for an address that is not registered', async () => {
    users.findByEmail.mockResolvedValue(null);

    const result = await service.resendEmailVerification('nobody@example.com');

    // Any difference here — wording, status, or whether an email goes out — turns this
    // route into a way to discover which addresses have accounts.
    expect(result.message).toBe(GENERIC);
    expect(email.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('says the same thing for an account that is already verified', async () => {
    users.findByEmail.mockResolvedValue({ ...unverifiedUser(), emailVerified: true });

    const result = await service.resendEmailVerification('carer@example.com');

    expect(result.message).toBe(GENERIC);
    expect(email.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('refuses a second request inside the cooldown', async () => {
    users.findByEmail.mockResolvedValue(unverifiedUser());
    users.findLatestSecurityToken.mockResolvedValue({ createdAt: new Date(Date.now() - 10_000) });

    // Without this the endpoint is a way to send someone a message every time it is called.
    await expect(service.resendEmailVerification('carer@example.com')).rejects.toBeInstanceOf(BadRequestException);
    expect(email.sendVerificationEmail).not.toHaveBeenCalled();
  });

  it('allows another request once the cooldown has passed', async () => {
    users.findByEmail.mockResolvedValue(unverifiedUser());
    users.findLatestSecurityToken.mockResolvedValue({ createdAt: new Date(Date.now() - 10 * 60_000) });

    await service.resendEmailVerification('carer@example.com');

    expect(email.sendVerificationEmail).toHaveBeenCalled();
  });

  it('normalises the address before looking it up', async () => {
    users.findByEmail.mockResolvedValue(unverifiedUser());

    await service.resendEmailVerification('  CARER@Example.com  ');

    // Registration stores a normalised address, so an unnormalised lookup would report
    // "no such account" to the person who just typed their own email.
    expect(users.findByEmail).toHaveBeenCalledWith('carer@example.com', { includeSensitive: true });
  });

  it('records a fresh verification token so the new code can be redeemed', async () => {
    users.findByEmail.mockResolvedValue(unverifiedUser());

    await service.resendEmailVerification('carer@example.com');

    // The emailed code is only usable because its hash is stored; without this the resend
    // would appear to work and the new code would be rejected.
    expect(users.createSecurityToken).toHaveBeenCalled();
  });
});
