/**
 * An email address with enough of it hidden to be safe on screen.
 *
 * `john@example.com` becomes `j***@example.com`. The verification page needs to tell
 * somebody which inbox to look in without printing the address in full: that page is
 * reachable mid-sign-in, and a shoulder-glance or a screenshot should not hand over a
 * working address.
 *
 * The domain is kept, because that is what tells a reader which of their inboxes to open,
 * and it gives away nothing they did not already type.
 */
export function maskEmail(email: string | null | undefined) {
  const trimmed = email?.trim() ?? '';
  const at = trimmed.lastIndexOf('@');
  if (at < 1) return '';

  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at);

  // One real character is enough to recognise your own address; a single-character local
  // part keeps none, so there is nothing to recognise and nothing to leak either.
  const visible = local.length > 1 ? local.slice(0, 1) : '';
  return `${visible}***${domain}`;
}

/** Where the masked address waits while the browser moves to the verification page. */
export const VERIFY_EMAIL_STORAGE_KEY = 'welluna:verify-email';

/**
 * Remembers which address a code was sent to, for the page that asks for the code.
 *
 * `sessionStorage`, not a URL parameter: an address in the address bar ends up in history,
 * in server logs and in any analytics that records paths. This is gone when the tab closes.
 */
export function rememberVerificationEmail(email: string) {
  try {
    window.sessionStorage.setItem(VERIFY_EMAIL_STORAGE_KEY, maskEmail(email));
  } catch {
    // Private windows and blocked site data land here. The page falls back to "your inbox".
  }
}

export function readVerificationEmail() {
  try {
    return window.sessionStorage.getItem(VERIFY_EMAIL_STORAGE_KEY) ?? '';
  } catch {
    return '';
  }
}
