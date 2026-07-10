import { AUTH_ACCESS_COOKIE, AUTH_COOKIE_PATH, AUTH_REFRESH_COOKIE } from './auth.constants';
import {
  buildSessionCookieOptions,
  clearAuthCookies,
  mapUserToAuthResponse,
  normalizeEmail,
  setAuthCookies,
} from './auth.utils';

describe('auth utilities', () => {
  it('normalizes email addresses before auth lookups', () => {
    expect(normalizeEmail('  User.Name+Care@Example.COM  ')).toBe('user.name+care@example.com');
  });

  it('builds httpOnly session cookie options with configured security settings', () => {
    expect(
      buildSessionCookieOptions({
        secure: true,
        sameSite: 'strict',
        domain: 'getwelluna.com',
      }),
    ).toEqual({
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: AUTH_COOKIE_PATH,
      domain: 'getwelluna.com',
    });
  });

  it('sets and clears access and refresh cookies consistently', () => {
    const response = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
    };
    const cookieOptions = buildSessionCookieOptions({ secure: true, sameSite: 'lax' });
    const now = Date.now();

    setAuthCookies(
      response as never,
      {
        sessionId: 'session-1',
        accessToken: 'access-token',
        accessTokenId: 'access-token-id',
        refreshToken: 'refresh-token',
        refreshTokenId: 'refresh-token-id',
        accessExpiresAt: new Date(now + 60_000),
        refreshExpiresAt: new Date(now + 120_000),
      },
      cookieOptions,
    );
    clearAuthCookies(response as never, cookieOptions);

    expect(response.cookie).toHaveBeenCalledWith(
      AUTH_ACCESS_COOKIE,
      'access-token',
      expect.objectContaining({ ...cookieOptions, maxAge: expect.any(Number) }),
    );
    expect(response.cookie).toHaveBeenCalledWith(
      AUTH_REFRESH_COOKIE,
      'refresh-token',
      expect.objectContaining({ ...cookieOptions, maxAge: expect.any(Number) }),
    );
    expect(response.clearCookie).toHaveBeenCalledWith(AUTH_ACCESS_COOKIE, cookieOptions);
    expect(response.clearCookie).toHaveBeenCalledWith(AUTH_REFRESH_COOKIE, cookieOptions);
  });

  it('maps only safe user fields into auth responses', () => {
    expect(
      mapUserToAuthResponse({
        id: 'user-1',
        email: 'care@example.com',
        fullName: 'Care User',
        emailVerified: true,
        mfaEnabled: false,
        isAdmin: false,
        plan: 'free',
        preferences: { onboardingCompleted: true },
        guideProgress: null,
        credentialsUpdatedAt: new Date('2026-07-01T00:00:00.000Z'),
        passwordHash: 'should-not-leak',
      } as never),
    ).toEqual({
      id: 'user-1',
      email: 'care@example.com',
      fullName: 'Care User',
      emailVerified: true,
      mfaEnabled: false,
      isAdmin: false,
      plan: 'free',
      preferences: { onboardingCompleted: true },
      guideProgress: null,
      credentialsUpdatedAt: new Date('2026-07-01T00:00:00.000Z'),
    });
  });
});
