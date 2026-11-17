/**
 * Temporary-inbox domains, for telling someone before they submit.
 *
 * The backend holds the authoritative copy in `auth/disposable-email-domains.ts` and refuses
 * these regardless of what the browser does — this list exists only so the person finds out
 * while their cursor is still in the field, rather than after a round trip. The two lists are
 * deliberately identical; if one changes, change both.
 */
const BLOCKED_EMAIL_DOMAINS: readonly string[] = [
  'mailinator.com',
  'guerrillamail.com',
  'yopmail.com',
  'temp-mail.org',
  '10minutemail.com',
  'throwaway.email',
  'maildrop.cc',
  'trashmail.com',
  'tempmail.com',
  'dispostable.com',
  'sharklasers.com',
  'mailnesia.com',
  'getnada.com',
  'mohmal.com',
  'emailondeck.com',
  'fakeinbox.com',
  'tempinbox.com',
  'mailcatch.com',
  'mailsac.com',
  'spam4.me',
  'plingest.com',
  'cybertemp.xyz',
  'tmail.delivery',
];

export const DISPOSABLE_EMAIL_MESSAGE =
  'We noticed you used a temporary inbox. For security, please switch to a permanent email address you check regularly. We send password resets and care alerts there, and temporary inboxes can be read by anyone.';

/**
 * Whether an address belongs to one of the blocked services.
 *
 * Subdomains count: several of these hand out addresses on arbitrary third-level domains,
 * so `anything.mailinator.com` is a working inbox and has to be caught too.
 */
export function isDisposableEmailDomain(email: string): boolean {
  const at = email.lastIndexOf('@');
  if (at === -1) return false;

  const domain = email.slice(at + 1).trim().toLowerCase().replace(/\.$/, '');
  if (!domain) return false;

  return BLOCKED_EMAIL_DOMAINS.some((blocked) => domain === blocked || domain.endsWith(`.${blocked}`));
}
