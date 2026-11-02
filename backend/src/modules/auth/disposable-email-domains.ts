/**
 * Registration domains that are not worth sending a care alert to.
 *
 * Welluna sends password resets and care alerts by email. A temporary inbox can be opened by
 * anybody who knows the address, so an account tied to one is an account whose reset link is
 * readable by strangers — and a care alert about a real person delivered to a public mailbox.
 *
 * The list is the client's, kept verbatim so it can be checked against theirs. It is a
 * blocklist rather than a live lookup on purpose: a network call on the registration path
 * would mean an outage at a third party becomes an outage at the front door, and the
 * disposable services people actually reach for change slowly.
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

const BLOCKED = new Set(BLOCKED_EMAIL_DOMAINS);

/** The message the client specified. Shown as-is, so it reads as guidance rather than a rejection. */
export const DISPOSABLE_EMAIL_MESSAGE =
  'We noticed you used a temporary inbox. For security, please switch to a permanent email address you check regularly. We send password resets and care alerts there, and temporary inboxes can be read by anyone.';

/**
 * Whether an address belongs to one of the blocked services.
 *
 * Subdomains count. Several of these services hand out addresses on arbitrary
 * third-level domains — `anything.mailinator.com` is a working mailinator inbox — so
 * matching the exact domain alone would block the front door and leave the window open.
 */
export function isDisposableEmailDomain(email: string): boolean {
  const at = email.lastIndexOf('@');
  if (at === -1) return false;

  const domain = email.slice(at + 1).trim().toLowerCase().replace(/\.$/, '');
  if (!domain) return false;

  if (BLOCKED.has(domain)) return true;

  // `mail.yopmail.com` ends with `.yopmail.com`; `notyopmail.com` does not.
  return BLOCKED_EMAIL_DOMAINS.some((blocked) => domain.endsWith(`.${blocked}`));
}

/** Exposed for the test that keeps this in step with the client's list. */
export const blockedEmailDomainsForTest = BLOCKED_EMAIL_DOMAINS;
