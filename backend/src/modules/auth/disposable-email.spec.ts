import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { RegisterDto } from './dto/register.dto';
import { DISPOSABLE_EMAIL_MESSAGE, blockedEmailDomainsForTest, isDisposableEmailDomain } from './disposable-email-domains';

/**
 * Blocking temporary inboxes at registration.
 *
 * Welluna emails password resets and care alerts. An account on a public mailbox is an
 * account whose reset link anybody can read, so the rule is worth holding exactly — including
 * the subdomain case, which is how most of these services actually hand addresses out.
 */
describe('disposable email domains', () => {
  describe('the check itself', () => {
    it.each(blockedEmailDomainsForTest)('rejects %s', (domain) => {
      expect(isDisposableEmailDomain(`someone@${domain}`)).toBe(true);
    });

    it('rejects a subdomain of a blocked service', () => {
      // `anything.mailinator.com` is a working mailinator inbox, so matching only the exact
      // domain would bolt the door and leave the window open.
      expect(isDisposableEmailDomain('someone@private.mailinator.com')).toBe(true);
    });

    it('ignores case and a trailing dot', () => {
      expect(isDisposableEmailDomain('Someone@YOPMAIL.com')).toBe(true);
      expect(isDisposableEmailDomain('someone@yopmail.com.')).toBe(true);
    });

    it('allows a domain that merely ends with the same letters', () => {
      // `notyopmail.com` is somebody else's domain, not a subdomain of a blocked one.
      expect(isDisposableEmailDomain('someone@notyopmail.com')).toBe(false);
      expect(isDisposableEmailDomain('someone@mytempmail.com')).toBe(false);
    });

    it('allows ordinary providers', () => {
      for (const address of ['carer@gmail.com', 'carer@outlook.com', 'carer@getwelluna.com', 'carer@nhs.net']) {
        expect(isDisposableEmailDomain(address)).toBe(false);
      }
    });

    it('does not throw on something that is not an address', () => {
      expect(isDisposableEmailDomain('not-an-email')).toBe(false);
      expect(isDisposableEmailDomain('')).toBe(false);
      expect(isDisposableEmailDomain('trailing@')).toBe(false);
    });
  });

  describe('registration', () => {
    const base = { password: 'VeryStrongPass!123', fullName: 'Alex Morgan' };

    it('refuses a blocked domain with the message the client specified', async () => {
      const dto = plainToInstance(RegisterDto, { ...base, email: 'carer@mailinator.com' });

      const errors = await validate(dto);
      const emailError = errors.find((error) => error.property === 'email');

      expect(emailError).toBeDefined();
      expect(Object.values(emailError!.constraints ?? {})).toContain(DISPOSABLE_EMAIL_MESSAGE);
    });

    it('accepts an ordinary address', async () => {
      const dto = plainToInstance(RegisterDto, { ...base, email: 'carer@gmail.com' });

      const errors = await validate(dto);

      expect(errors.find((error) => error.property === 'email')).toBeUndefined();
    });

    it('reports a malformed address once, not twice', async () => {
      const dto = plainToInstance(RegisterDto, { ...base, email: 'not-an-email' });

      const errors = await validate(dto);
      const emailError = errors.find((error) => error.property === 'email');

      // Showing "enter a valid email" and the temporary-inbox notice together for one typo
      // reads as two separate problems.
      expect(Object.keys(emailError?.constraints ?? {})).toEqual(['isEmail']);
    });
  });
});
