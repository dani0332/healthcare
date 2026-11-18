import 'server-only';

import { SSR_FETCH_HEADERS } from './ssr-fetch';

/**
 * Whether the customer-facing product is open, read from the platform's feature flags.
 *
 * Fetched on the server and threaded through `CustomerAccessProvider` rather than queried
 * from the browser, because the header is the thing it controls: a client fetch would render
 * "Sign in" and then remove it a moment later, which on a pre-launch site shows visitors a
 * door that is not there.
 */
export type CustomerAccess = {
  signInEnabled: boolean;
  registrationEnabled: boolean;
  waitlistEnabled: boolean;
};

/**
 * Mirrors `defaultEnabled` in the backend's `feature-flags.registry.ts`.
 *
 * Used when the API cannot be reached. Open is the safer failure here: the API enforces the
 * real answer regardless, so the worst case is a sign-in link that returns a clear "not open
 * yet" message — whereas failing closed would hide the waitlist form and silently lose the
 * sign-ups that a pre-launch site exists to collect.
 */
const FALLBACK: CustomerAccess = {
  signInEnabled: true,
  registrationEnabled: true,
  waitlistEnabled: true,
};

function resolveApiBase() {
  const configured = (process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL || '').trim().replace(/\/+$/, '');
  return configured || 'http://localhost:4000/api/v1';
}

export async function fetchCustomerAccess(): Promise<CustomerAccess> {
  const url = `${resolveApiBase()}/feature-flags`;

  try {
    const response = await fetch(url, {
      headers: SSR_FETCH_HEADERS,
      // Short revalidate: flipping the switch in the admin console should reach the public
      // site within a minute, without a deploy and without making every page view a fetch.
      next: { revalidate: 30 },
    });

    if (!response.ok) {
      /*
        Say so. This used to return the fallback in silence, which is how a closed site went
        on showing open doors for a day without anybody being able to tell whether the flag,
        the API or the page was at fault. The flags are not secret and the URL is not
        sensitive, so there is nothing here that cannot go in a log.
      */
      console.error(
        `[customer-access] ${url} answered ${response.status}; falling back to the open defaults, ` +
          'so the public site may advertise entry points that are switched off.',
      );
      return FALLBACK;
    }

    const payload = (await response.json()) as { flags?: Record<string, boolean> };
    const flags = payload.flags ?? {};

    // `??` not `||`: an explicit `false` must survive, and a flag the API has never heard of
    // falls back to the code default rather than to "off".
    return {
      signInEnabled: flags.customer_sign_in ?? FALLBACK.signInEnabled,
      registrationEnabled: flags.customer_registration ?? FALLBACK.registrationEnabled,
      waitlistEnabled: flags.customer_waitlist ?? FALLBACK.waitlistEnabled,
    };
  } catch (error) {
    console.error(
      `[customer-access] ${url} could not be reached (${error instanceof Error ? error.message : 'unknown error'}); ` +
        'falling back to the open defaults.',
    );
    return FALLBACK;
  }
}
