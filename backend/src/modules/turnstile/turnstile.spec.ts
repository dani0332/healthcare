import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { RequireTurnstile, TurnstileGuard, TURNSTILE_ACTION_METADATA } from '../../common/guards/turnstile.guard';
import { TurnstileService } from './turnstile.service';

function siteverifyReturns(body: { success?: boolean; 'error-codes'?: string[] }, ok = true) {
  return jest.fn(async () => ({ ok, status: ok ? 200 : 502, json: async () => body })) as unknown as typeof fetch;
}

function contextFor(body: unknown, headers: Record<string, string> = {}) {
  const request = { body, headers, ip: '203.0.113.7' };
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => () => undefined,
    getClass: () => class {},
  } as never;
}

describe('TurnstileService', () => {
  let service: TurnstileService;
  const realFetch = global.fetch;

  beforeEach(async () => {
    process.env.FRONTEND_URL = 'http://localhost:3000';
    process.env.TURNSTILE_SECRET_KEY = 'secret';
    process.env.NODE_ENV = 'test';

    const moduleRef = await Test.createTestingModule({ providers: [TurnstileService] }).compile();
    service = moduleRef.get(TurnstileService);
  });

  afterEach(() => {
    global.fetch = realFetch;
    jest.clearAllMocks();
  });

  it('accepts a token Cloudflare confirms', async () => {
    global.fetch = siteverifyReturns({ success: true });

    await expect(service.verify('token', '203.0.113.7', 'login')).resolves.toBeUndefined();
  });

  it('sends the client address so Cloudflare can check who solved the challenge', async () => {
    const fetchMock = siteverifyReturns({ success: true });
    global.fetch = fetchMock;

    await service.verify('token', '203.0.113.7', 'login');

    const body = (fetchMock as jest.Mock).mock.calls[0][1].body as URLSearchParams;
    expect(body.get('remoteip')).toBe('203.0.113.7');
    expect(body.get('response')).toBe('token');
  });

  it('reports a reused token differently from a malformed one', async () => {
    // Turnstile tokens are single-use: verifying the same one twice comes back as
    // `timeout-or-duplicate`. That needs "try the challenge again", where a malformed
    // token usually means the widget never completed.
    global.fetch = siteverifyReturns({ success: false, 'error-codes': ['timeout-or-duplicate'] });

    await expect(service.verify('used-already', null, 'login')).rejects.toThrow(/expired or was already used/i);
  });

  it('rejects an invalid token', async () => {
    global.fetch = siteverifyReturns({ success: false, 'error-codes': ['invalid-input-response'] });

    await expect(service.verify('nonsense', null, 'login')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses when no token was supplied', async () => {
    global.fetch = siteverifyReturns({ success: true });

    await expect(service.verify(undefined, null, 'login')).rejects.toThrow(/complete the security check/i);
    await expect(service.verify('   ', null, 'login')).rejects.toThrow(/complete the security check/i);
  });

  it('treats Cloudflare being unreachable as unavailable, not as a failed challenge', async () => {
    global.fetch = jest.fn(async () => {
      throw new Error('network down');
    }) as unknown as typeof fetch;

    // An outage must not read to every user as though they got the puzzle wrong.
    await expect(service.verify('token', null, 'login')).rejects.toBeInstanceOf(ServiceUnavailableException);
  });

  describe('when no secret is configured', () => {
    it('refuses in production rather than serving an unprotected form', async () => {
      process.env.NODE_ENV = 'production';
      // Production rejects a localhost frontend URL outright, so the environment has to
      // look like production for the service to construct at all.
      process.env.FRONTEND_URL = 'https://app.getwelluna.com';
      delete process.env.TURNSTILE_SECRET_KEY;

      const moduleRef = await Test.createTestingModule({ providers: [TurnstileService] }).compile();
      const unconfigured = moduleRef.get(TurnstileService);

      await expect(unconfigured.verify('token', null, 'login')).rejects.toBeInstanceOf(ServiceUnavailableException);
    });

    it('allows other environments through, so local sign-in still works', async () => {
      process.env.NODE_ENV = 'development';
      delete process.env.TURNSTILE_SECRET_KEY;

      const moduleRef = await Test.createTestingModule({ providers: [TurnstileService] }).compile();
      const unconfigured = moduleRef.get(TurnstileService);

      await expect(unconfigured.verify(undefined, null, 'login')).resolves.toBeUndefined();
    });
  });
});

describe('TurnstileGuard', () => {
  let guard: TurnstileGuard;
  let verify: jest.Mock;

  beforeEach(() => {
    verify = jest.fn();
    guard = new TurnstileGuard(new Reflector(), { verify } as unknown as TurnstileService);
  });

  it('takes the token from the request body', async () => {
    jest.spyOn(Reflector.prototype, 'getAllAndOverride').mockReturnValue('login');

    await guard.canActivate(contextFor({ email: 'a@b.com', turnstileToken: 'from-widget' }));

    expect(verify).toHaveBeenCalledWith('from-widget', expect.any(String), 'login');
  });

  it('passes undefined when the body carries no token, so the service decides', async () => {
    jest.spyOn(Reflector.prototype, 'getAllAndOverride').mockReturnValue('login');

    await guard.canActivate(contextFor({ email: 'a@b.com' }));

    expect(verify).toHaveBeenCalledWith(undefined, expect.any(String), 'login');
  });

  it('ignores a non-string token rather than passing it on', async () => {
    jest.spyOn(Reflector.prototype, 'getAllAndOverride').mockReturnValue('login');

    await guard.canActivate(contextFor({ turnstileToken: { nested: 'object' } }));

    expect(verify).toHaveBeenCalledWith(undefined, expect.any(String), 'login');
  });

  it('allows an undecorated route through untouched', async () => {
    jest.spyOn(Reflector.prototype, 'getAllAndOverride').mockReturnValue(undefined);

    await expect(guard.canActivate(contextFor({}))).resolves.toBe(true);
    expect(verify).not.toHaveBeenCalled();
  });

  it('exposes the action through its decorator', () => {
    // The metadata key is what the guard reads; if the decorator stopped setting it, every
    // protected route would silently become unprotected.
    class Example {
      @RequireTurnstile('register')
      handler() {}
    }

    expect(Reflect.getMetadata(TURNSTILE_ACTION_METADATA, Example.prototype.handler)).toBe('register');
  });
});
