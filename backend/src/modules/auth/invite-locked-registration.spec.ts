import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { PasswordService } from './services/password.service';
import { AuthSessionService } from './services/auth-session.service';
import { MfaService } from './services/mfa.service';
import { EmailService } from '../notifications/email.service';
import { SubscriptionsService } from '../subscriptions/subscriptions.service';
import { UsersService } from '../users/users.service';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';

/**
 * An invitation can only open an account for the address it was sent to.
 *
 * Blocking this at acceptance alone was not enough: anybody holding a forwarded link could
 * register with their own address, verify it, and only then be told no -- by which point an
 * account existed that the invitation was never for. The lock belongs at registration, and
 * these hold it there.
 */
describe('registration from an invitation', () => {
  const invite = (overrides: Partial<CareCircleMemberEntity> = {}) =>
    ({
      email: 'invited@example.com',
      status: CircleMemberStatus.PENDING,
      inviteAccepted: false,
      userId: null,
      inviteExpiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
      profile: { fullName: 'Margaret Doyle' },
      ...overrides,
    }) as CareCircleMemberEntity;

  async function buildService(found: CareCircleMemberEntity | null) {
    // The verification email's link is built from this.
    process.env.FRONTEND_URL = 'http://localhost:3000';

    const users = {
      createUser: jest.fn().mockResolvedValue({ id: 'user-1', email: 'invited@example.com', fullName: 'New Person' }),
      createSecurityToken: jest.fn().mockResolvedValue({}),
      findByEmail: jest.fn().mockResolvedValue(null),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UsersService, useValue: users },
        { provide: PasswordService, useValue: { hash: jest.fn().mockResolvedValue('hash'), hashToken: (v: string) => `hash:${v}` } },
        { provide: AuthSessionService, useValue: {} },
        { provide: MfaService, useValue: {} },
        { provide: EmailService, useValue: { sendVerificationEmail: jest.fn() } },
        { provide: SubscriptionsService, useValue: { startTrial: jest.fn() } },
        { provide: getRepositoryToken(CareCircleMemberEntity), useValue: { findOne: jest.fn().mockResolvedValue(found) } },
      ],
    }).compile();

    return { service: moduleRef.get(AuthService), users };
  }

  const dto = (email: string, inviteToken?: string) => ({
    email,
    password: 'VeryStrongPass!123',
    fullName: 'New Person',
    ...(inviteToken ? { inviteToken } : {}),
  });

  it('refuses an address that is not the invited one, and names it masked', async () => {
    const { service, users } = await buildService(invite());

    await expect(service.register(dto('stranger@example.com', 'token-1'))).rejects.toThrow(ForbiddenException);
    await expect(service.register(dto('stranger@example.com', 'token-1'))).rejects.toThrow(
      'This invitation was sent to i***@example.com. Please sign up or sign in with that email to accept.',
    );
    expect(users.createUser).not.toHaveBeenCalled();
  });

  it('accepts the invited address whatever case it is typed in', async () => {
    const { service, users } = await buildService(invite());

    await service.register(dto('Invited@Example.COM', 'token-1'));

    expect(users.createUser).toHaveBeenCalledTimes(1);
  });

  it('refuses a token that matches no invitation', async () => {
    const { service, users } = await buildService(null);

    await expect(service.register(dto('anyone@example.com', 'token-missing'))).rejects.toThrow(BadRequestException);
    expect(users.createUser).not.toHaveBeenCalled();
  });

  it('says a spent link is spent, rather than calling it expired', async () => {
    // Acceptance clears the expiry, so checking expiry first would mislabel every used link.
    const { service } = await buildService(invite({ inviteAccepted: true, inviteExpiresAt: null }));

    await expect(service.register(dto('invited@example.com', 'token-1'))).rejects.toThrow(
      'This invite link has already been used.',
    );
  });

  it('refuses an expired link', async () => {
    const { service } = await buildService(invite({ inviteExpiresAt: new Date(Date.now() - 1000) }));

    await expect(service.register(dto('invited@example.com', 'token-1'))).rejects.toThrow(
      'This invite link has expired. Please request a new invitation.',
    );
  });

  it('leaves ordinary sign-up alone when there is no invitation', async () => {
    const { service, users } = await buildService(null);

    await service.register(dto('someone@example.com'));

    expect(users.createUser).toHaveBeenCalledTimes(1);
  });
});
