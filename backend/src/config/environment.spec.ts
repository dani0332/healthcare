import { getEnvironment } from './environment';

/**
 * Which addresses the API answers to, and which one it puts in an email.
 *
 * These are two different questions and were being answered by one setting. Moving the app
 * to its own hostname needs both `www.getwelluna.com` and `app.getwelluna.com` to work at
 * once while DNS and bookmarks catch up, and a comma-separated `FRONTEND_URL` used to throw
 * on `new URL()` and take the whole configuration down with it.
 */
describe('frontend origins', () => {
  const saved = { ...process.env };

  afterEach(() => {
    process.env = { ...saved };
  });

  function configure(env: Record<string, string | undefined>) {
    process.env = { ...saved, ...env };
    return getEnvironment();
  }

  it('takes a single frontend URL as both the canonical address and the only origin', () => {
    const environment = configure({ FRONTEND_URL: 'https://www.getwelluna.com' });

    expect(environment.frontendUrl).toBe('https://www.getwelluna.com');
    expect(environment.allowedOrigins).toEqual(['https://www.getwelluna.com']);
  });

  it('accepts a comma-separated list and treats the first entry as canonical', () => {
    const environment = configure({
      FRONTEND_URL: 'https://app.getwelluna.com, https://www.getwelluna.com',
    });

    expect(environment.frontendUrl).toBe('https://app.getwelluna.com');
    expect(environment.allowedOrigins).toEqual([
      'https://app.getwelluna.com',
      'https://www.getwelluna.com',
    ]);
  });

  it('adds ALLOWED_ORIGINS without moving the canonical address', () => {
    const environment = configure({
      FRONTEND_URL: 'https://app.getwelluna.com',
      ALLOWED_ORIGINS: 'https://www.getwelluna.com',
    });

    expect(environment.frontendUrl).toBe('https://app.getwelluna.com');
    expect(environment.allowedOrigins).toEqual([
      'https://app.getwelluna.com',
      'https://www.getwelluna.com',
    ]);
  });

  it('lists each origin once however many settings name it', () => {
    const environment = configure({
      FRONTEND_URL: 'https://app.getwelluna.com',
      ALLOWED_ORIGINS: 'https://app.getwelluna.com/, https://app.getwelluna.com',
    });

    expect(environment.allowedOrigins).toEqual(['https://app.getwelluna.com']);
  });

  it('drops an entry that is not a URL rather than failing to start', () => {
    const environment = configure({
      FRONTEND_URL: 'https://app.getwelluna.com',
      ALLOWED_ORIGINS: 'not a url, https://www.getwelluna.com',
    });

    expect(environment.allowedOrigins).toEqual([
      'https://app.getwelluna.com',
      'https://www.getwelluna.com',
    ]);
  });
});
