import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthSessionService } from './services/auth-session.service';

describe('AuthController integration smoke', () => {
  let app: INestApplication;
  const authService = {
    register: jest.fn(),
    verifyEmail: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    process.env.FRONTEND_URL = 'http://localhost:3000';
    process.env.COOKIE_SECURE = 'false';
    process.env.COOKIE_SAMESITE = 'lax';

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
    await app.close();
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
