'use client';

/**
 * Where to send somebody once they are signed in.
 *
 * ## The split this exists to close
 *
 * The marketing site and the application were given separate hostnames: `www.getwelluna.com`
 * for the public pages, `app.getwelluna.com` for the signed-in product. The client bundle is
 * built against `app` — `NEXT_PUBLIC_APP_URL` and `NEXT_PUBLIC_API_URL` both point there —
 * but the sign-in form finished with `router.replace('/dashboard')`, a *relative* path, which
 * keeps the browser on whichever host the form happened to be served from.
 *
 * Sign in at `www` and the result was not merely an unwanted address. The API call goes to
 * `app`, so the session cookie is set on `app`; `proxy.ts` then guards `/dashboard` by
 * reading that cookie, and on `www` it is not there. The dashboard bounced straight back to
 * the login page — a loop, with correct credentials.
 *
 * Sending the browser to the canonical origin after authentication puts the page on the same
 * host as the cookie and ends the loop. It also does what the domain cutover asked for: the
 * signed-in product lives at `app`.
 *
 * ## Why a full navigation and not `router.replace`
 *
 * Next's router moves within one origin. Crossing to another host is a document navigation,
 * so this hands off to `window.location`. That is also what makes the new host read the
 * cookie on arrival rather than inheriting a client-side cache from the old one.
 */

/**
 * The absolute URL to land on, or `null` when the current origin is already correct.
 *
 * Returns `null` generously — an unset variable, a malformed one, a server-side call, or a
 * host that already matches. Every one of those means "carry on with the relative path",
 * which is the behaviour every environment except production needs: staging and local serve
 * the site and the app from a single origin, so there is nothing to cross.
 */
export function resolveCanonicalAuthUrl(path: string): string | null {
  if (typeof window === 'undefined') return null;

  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!configured) return null;

  try {
    const target = new URL(path, configured);

    // Same place already. Relative navigation is cheaper and keeps the SPA transition.
    if (target.origin === window.location.origin) return null;

    // Only ever move between hosts of the same site. `NEXT_PUBLIC_APP_URL` is ours and is
    // not attacker-controlled, but a redirect helper that will send a freshly authenticated
    // browser to an arbitrary origin is the kind of thing that becomes one later.
    const currentRoot = registrableSuffix(window.location.hostname);
    if (registrableSuffix(target.hostname) !== currentRoot) return null;

    return target.toString();
  } catch {
    return null;
  }
}

/** The last two labels of a hostname — enough to tell `app.getwelluna.com` from elsewhere. */
function registrableSuffix(hostname: string) {
  return hostname.toLowerCase().split('.').slice(-2).join('.');
}

/**
 * Go to `path`, crossing to the canonical application host when there is one.
 *
 * `replace` rather than `assign`: the login screen should not be a back-button away from a
 * signed-in session.
 */
export function navigateAfterAuth(path: string, fallback: (path: string) => void) {
  const canonical = resolveCanonicalAuthUrl(path);

  if (canonical) {
    window.location.replace(canonical);
    return;
  }

  fallback(path);
}
