/**
 * The wording version of the care-authority consent shown at the end of onboarding.
 *
 * Bump this whenever the sentence the person ticks changes. Each version is stored as its
 * own row, so an account that agreed to the old wording keeps an accurate record of what it
 * was actually shown rather than inheriting the new text retroactively.
 *
 * The matching copy lives in the completion panel on the frontend; changing one without the
 * other would file an attestation against wording nobody saw.
 */
export const CARE_AUTHORITY_CONSENT_VERSION = '2026-11-02';
