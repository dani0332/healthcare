import { setAuthCookies } from './auth.utils';
import type { AuthTokenPair, SessionCookieOptions } from './auth.types';
import type { Response } from 'express';

/**
 * How long a session lasts, and what decides it.
 *
 * "Keep me signed in on this device" is the one control on the sign-in page that makes a
 * promise about time, and for a long while it made none: the checkbox was wired to nothing
 * at all. Wiring it exposed a second fault one layer down -- the controller wrote a
 * hardcoded seven-day cookie whatever the token said -- so a 30-day session would still
 * have been thrown out after a week, and the fix would have looked right and not worked.
 *
 * These are about the cookie, which is the part that was wrong. The token's own lifetime is
 * covered where it is signed.
 */
describe('session cookie lifetime', () => {
  const options: SessionCookieOptions = {
    httpOnly: true,
    secure: false,
    sameSite: 'strict',
    path: '/',
  };

  function capture() {
    const written: Array<{ name: string; maxAge: number }> = [];
    const response = {
      cookie: (name: string, _value: string, opts: { maxAge: number }) => {
        written.push({ name, maxAge: opts.maxAge });
      },
    } as unknown as Response;
    return { response, written };
  }

  function pair(refreshMs: number): AuthTokenPair {
    return {
      accessToken: 'a',
      refreshToken: 'r',
      accessExpiresAt: new Date(Date.now() + 15 * 60 * 1000),
      refreshExpiresAt: new Date(Date.now() + refreshMs),
      sessionId: 's',
      accessTokenId: 'at',
      refreshTokenId: 'rt',
    };
  }

  const DAY = 24 * 60 * 60 * 1000;
  const refreshMaxAge = (written: Array<{ name: string; maxAge: number }>) =>
    written.find((c) => c.name === 'kc_refresh')!.maxAge;

  it('gives an ordinary session the lifetime of its own token', () => {
    const { response, written } = capture();

    setAuthCookies(response, pair(7 * DAY), options);

    expect(Math.round(refreshMaxAge(written) / DAY)).toBe(7);
  });

  it('gives a remembered session thirty days, not seven', () => {
    const { response, written } = capture();

    setAuthCookies(response, pair(30 * DAY), options);

    expect(Math.round(refreshMaxAge(written) / DAY)).toBe(30);
  });

  it('never outlives the token it carries', () => {
    const { response, written } = capture();
    const refreshMs = 30 * DAY;

    setAuthCookies(response, pair(refreshMs), options);

    expect(refreshMaxAge(written)).toBeLessThanOrEqual(refreshMs);
  });

  it('falls back rather than throwing when an expiry is missing', () => {
    // A malformed envelope is a programming error. Answering it with a 500 on the sign-in
    // path would turn a slightly wrong cookie into an account nobody can get into.
    const { response, written } = capture();
    const broken = { ...pair(7 * DAY), refreshExpiresAt: undefined } as unknown as AuthTokenPair;

    expect(() => setAuthCookies(response, broken, options)).not.toThrow();
    expect(Math.round(refreshMaxAge(written) / DAY)).toBe(7);
  });
});
