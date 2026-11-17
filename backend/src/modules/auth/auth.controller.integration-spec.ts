import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { TurnstileService } from '../turnstile/turnstile.service';
import { FeatureFlagsService } from '../platform-config/feature-flags.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSessionService } from './services/auth-session.service';

describe('AuthController integration smoke', () => {
  let app: INestApplication;
  let turnstile: { verify: jest.Mock };
  const authService = {
    register: jest.fn(),
    verifyEmail: jest.fn(),
  };
  // Backs `CustomerAccessGuard`. Open by default here so these cases exercise the handlers;
  // the closed path has its own test below.
  const featureFlags = {
    isEnabled: jest.fn().mockResolvedValue(true),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    featureFlags.isEnabled.mockResolvedValue(true);
    process.env.FRONTEND_URL = 'http://localhost:3000';
    process.env.COOKIE_SECURE = 'false';
    process.env.COOKIE_SAMESITE = 'lax';

    turnstile = { verify: jest.fn().mockResolvedValue(undefined) };

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authService },
        {
          provide: AuthSessionService,
          useValue: {
            issueChallengeToken: jest.fn(),
            verifyChallengeToken: jest.fn(),
          },
        },
        {
          provide: AuditService,
          useValue: {
            record: jest.fn(),
          },
        },
        { provide: FeatureFlagsService, useValue: featureFlags },
        // The controller now carries `TurnstileGuard`. A stub that always passes keeps
        // these tests about registration and cookies; the challenge itself has its own
        // suite in `modules/turnstile`.
        { provide: TurnstileService, useValue: turnstile },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterEach(async () => {
    // Guarded because a failure inside `beforeEach` leaves `app` undefined, and an
    // unguarded close then reports "cannot read 'close'" instead of the real cause.
    await app?.close();
  });

  it('refuses registration when customer registration is switched off', async () => {
    featureFlags.isEnabled.mockResolvedValue(false);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'care@example.com', password: 'StrongPass123!', fullName: 'Care User' })
      .expect(403);

    // The point of the guard: the handler is never reached, so no account is created.
    expect(authService.register).not.toHaveBeenCalled();
    expect(featureFlags.isEnabled).toHaveBeenCalledWith('customer_registration');
  });

  it('registers a user and returns pending verification without session cookies', async () => {
    authService.register.mockResolvedValue({
      authenticated: false,
      user: {
        id: 'user-1',
        email: 'care@example.com',
        fullName: 'Care User',
        emailVerified: false,
        mfaEnabled: false,
        isAdmin: false,
        plan: 'free',
        preferences: null,
        guideProgress: null,
        credentialsUpdatedAt: null,
      },
      pendingVerification: true,
      message: 'Verification code sent. Check your email to activate your account.',
    });

    const response = await request(app.getHttpServer())
      .post('/auth/register')
      .send({
        email: 'care@example.com',
        password: 'StrongPass123!',
        fullName: 'Care User',
      })
      .expect(201);

    expect(response.body).toMatchObject({
      authenticated: false,
      pendingVerification: true,
      message: 'Verification code sent. Check your email to activate your account.',
    });
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(authService.register).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'care@example.com',
        fullName: 'Care User',
      }),
      expect.any(String),
    );
  });

  it('sets auth cookies when email verification returns tokens', async () => {
    authService.verifyEmail.mockResolvedValue({
      authenticated: true,
      user: {
        id: 'user-1',
        email: 'care@example.com',
        fullName: 'Care User',
        emailVerified: true,
        mfaEnabled: false,
        isAdmin: false,
        plan: 'free',
        preferences: { onboardingCompleted: true },
        guideProgress: null,
        credentialsUpdatedAt: null,
      },
      tokens: {
        accessToken: 'access-token',
        refreshToken: 'refresh-token',
        // The cookies are written from these; the controller no longer invents its own.
        accessExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
        refreshExpiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
      message: 'Email verified successfully. Taking you to your setup.',
    });

    const response = await request(app.getHttpServer()).post('/auth/verify-email').send({ code: '123456' }).expect(201);

    expect(response.body).toMatchObject({
      authenticated: true,
      user: {
        email: 'care@example.com',
        emailVerified: true,
      },
    });
    expect(response.body.tokens).toBeUndefined();
    expect(response.headers['set-cookie']).toEqual(
      expect.arrayContaining([expect.stringContaining('kc_access=access-token'), expect.stringContaining('kc_refresh=refresh-token')]),
    );
  });
});
