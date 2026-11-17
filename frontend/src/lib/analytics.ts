import type { PostHog } from 'posthog-js';

/**
 * Product analytics, with health information kept out of it.
 *
 * Three rules shape everything below, and all three matter more here than the analytics do:
 *
 * 1. **Nothing is sent without consent.** The cookie banner's Accept is what turns this on.
 *    Reject, or no answer yet, means the SDK is never even loaded.
 * 2. **Autocapture is off.** PostHog's default captures clicks with the text of what was
 *    clicked and the names of nearby inputs. On a page listing someone's medications that is
 *    a diagnosis leaving the building. Every event here is one this codebase names on
 *    purpose, and every property is one of a fixed set.
 * 3. **URLs are templates, never the real path.** `/medications/7c9e…` identifies a
 *    prescription; `/medications/[id]` does not. Session recording is off for the same
 *    reason — there is no safe way to record a screen that shows a care record.
 *
 * The whole module is inert unless `NEXT_PUBLIC_POSTHOG_KEY` is set, so a deployment without
 * a key behaves exactly as it did before any of this existed.
 */

export const POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY ?? '';
export const POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST ?? 'https://us.i.posthog.com';

/** Whether analytics is configured at all. False on any deployment without a key. */
export const isAnalyticsConfigured = POSTHOG_KEY.length > 0;

/**
 * The events this app sends, and the only properties each may carry.
 *
 * A closed list rather than free-form `capture()` calls: it is the difference between
 * reviewing what leaves the browser once, here, and reviewing it at every call site forever.
 */
export const ANALYTICS_EVENTS = {
  page_viewed: ['route', 'locale'],
  signed_up: [],
  signed_in: ['method'],
  signed_out: [],
  care_profile_created: ['relationship_kind'],
  care_circle_invite_sent: ['role'],
  plan_limit_reached: ['limit'],
  checkout_started: ['plan', 'interval'],
  calendar_feed_subscribed: [],
  document_uploaded: [],
  role_permissions_changed: ['role'],
} as const;

export type AnalyticsEvent = keyof typeof ANALYTICS_EVENTS;
export type AnalyticsProperties = Record<string, string | number | boolean | null | undefined>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** A long opaque segment: an invite token, a QR token, a Stripe session. */
const OPAQUE = /^[A-Za-z0-9_-]{16,}$/;

/**
 * Turns a real path into a route template.
 *
 * `/es/medications/7c9e…/edit` becomes `/es/medications/[id]/edit`, and the query string and
 * fragment go entirely — `?token=…` on the accept-invite page is a credential.
 */
export function routeTemplate(pathname: string): string {
  const [path] = pathname.split(/[?#]/);

  const segments = path.split('/').map((segment) => {
    if (!segment) return segment;
    if (UUID.test(segment)) return '[id]';
    if (/^\d+$/.test(segment)) return '[id]';
    if (OPAQUE.test(segment)) return '[token]';
    return segment;
  });

  return segments.join('/') || '/';
}

let client: PostHog | null = null;
let loading: Promise<PostHog | null> | null = null;

/**
 * Strips anything PostHog adds by default that could carry a record id.
 *
 * The SDK attaches `$current_url`, `$pathname` and `$referrer` to every event. Those are the
 * real URLs, so they are replaced with templates rather than trusted.
 */
function sanitizeProperties(properties: Record<string, unknown>) {
  const next = { ...properties };

  for (const key of ['$current_url', '$pathname', '$referrer', '$initial_current_url', '$initial_pathname', '$initial_referrer']) {
    const value = next[key];
    if (typeof value !== 'string' || !value) continue;

    try {
      const url = new URL(value, 'https://app.getwelluna.com');
      next[key] = `${url.origin}${routeTemplate(url.pathname)}`;
    } catch {
      next[key] = routeTemplate(value);
    }
  }

  // The page title can contain a profile's name — "Margaret Doyle · Medications".
  delete next.$title;
  delete next.title;

  return next;
}

/** Loads and starts the SDK. Resolves to null when analytics is not configured. */
export async function startAnalytics(): Promise<PostHog | null> {
  if (!isAnalyticsConfigured || typeof window === 'undefined') return null;
  if (client) return client;
  if (loading) return loading;

  loading = import('posthog-js')
    .then(({ default: posthog }) => {
      posthog.init(POSTHOG_KEY, {
        api_host: POSTHOG_HOST,
        // Everything this app sends is named in ANALYTICS_EVENTS. See rule 2 above.
        autocapture: false,
        capture_pageview: false,
        capture_pageleave: false,
        // There is no safe way to record a screen showing someone's care record.
        disable_session_recording: true,
        disable_surveys: true,
        // No anonymous person profile for visitors who never sign in.
        person_profiles: 'identified_only',
        respect_dnt: true,
        sanitize_properties: sanitizeProperties,
      });
      client = posthog;
      return posthog;
    })
    .catch(() => {
      // An ad blocker, an offline device, a blocked host. Analytics is never load-bearing.
      return null;
    });

  return loading;
}

/**
 * Stops capturing and forgets this browser.
 *
 * Called when consent is withdrawn, so a previously accepted visitor who then rejects is
 * opted out rather than merely stopped.
 */
export function stopAnalytics() {
  if (!client) return;

  try {
    client.opt_out_capturing();
    client.reset();
  } catch {
    // Nothing to do: the SDK is already gone or was never reachable.
  }
}

/** Ties events to a user by id alone — never their email, name or care profiles. */
export function identifyUser(userId: string) {
  client?.identify(userId);
}

/** Forgets the signed-in user, so the next person on a shared device is not them. */
export function resetIdentity() {
  client?.reset();
}

export function trackEvent(event: AnalyticsEvent, properties: AnalyticsProperties = {}) {
  if (!client) return;

  const allowed = ANALYTICS_EVENTS[event] as readonly string[];
  const payload: AnalyticsProperties = {};

  for (const key of allowed) {
    const value = properties[key];
    if (value !== undefined) payload[key] = value;
  }

  client.capture(event, payload);
}

export function trackPageView(pathname: string, locale?: string) {
  trackEvent('page_viewed', { route: routeTemplate(pathname), locale });
}
