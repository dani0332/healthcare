import type { CookieConsentChoice } from '@/types/layout';

/**
 * Where the cookie banner's answer is kept, and how anything else finds out about it.
 *
 * The key predates the rename to Welluna. Changing it would re-prompt every existing visitor
 * for a choice they have already made, which is worse than the stale name.
 */
export const COOKIE_CONSENT_KEY = 'kincare-cookie-consent';

/** Fired on this tab when the banner is answered, so analytics reacts without a reload. */
export const COOKIE_CONSENT_EVENT = 'welluna:cookie-consent';

export function readCookieConsent(): CookieConsentChoice {
  if (typeof window === 'undefined') return 'pending';

  try {
    const stored = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    return stored === 'accepted' || stored === 'dismissed' ? stored : 'pending';
  } catch {
    // Private windows and blocked site data land here. No stored choice means no consent.
    return 'pending';
  }
}

export function writeCookieConsent(choice: Exclude<CookieConsentChoice, 'pending'>) {
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  } catch {
    // The choice still applies for this page view; it just will not be remembered.
  }

  window.dispatchEvent(new CustomEvent(COOKIE_CONSENT_EVENT, { detail: choice }));
}

/** Analytics runs on an explicit yes. Pending and rejected are both "no". */
export function hasAnalyticsConsent(choice: CookieConsentChoice) {
  return choice === 'accepted';
}
