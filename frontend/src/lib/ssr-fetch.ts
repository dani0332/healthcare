/**
 * Headers for a fetch the **server** makes to our own API.
 *
 * ## Why this exists
 *
 * The deployed site sits behind Cloudflare. Server-side fetches leave an ECS task, so they
 * come from a datacentre IP, and Cloudflare's bot protection answered them with the
 * "Just a moment..." interstitial and a 403. Every one of these call sites treats a non-OK
 * response as "no data" and carries on quietly, so the symptom was never an error — it was
 * a public site advertising sign-in, registration and a waitlist that were all switched
 * off, with nothing in any log to say why.
 *
 * ## What was actually measured
 *
 * Run from inside the production VPC against `www.getwelluna.com`:
 *
 * | request | result |
 * | --- | --- |
 * | bare `fetch` (Node's default agent) | 403 |
 * | with a Chrome user-agent | 403 |
 * | with a Chrome user-agent plus `accept` headers | 403 |
 * | with `Welluna-SSR/1.0` | 200, nine times out of nine |
 *
 * Claiming to be a browser from a datacentre is the exact signature the protection looks
 * for, so dressing the request up makes it worse. Naming ourselves plainly is both what
 * works and what is true.
 *
 * ## Use it for every server-side call to our own API
 *
 * A browser calling the API directly is unaffected — it is a real browser on a real
 * network. This is only for fetches made from the server: feature flags, managed content,
 * the LunaTag emergency card, and the API proxy.
 */
export const SSR_FETCH_HEADERS: Readonly<Record<string, string>> = Object.freeze({
  'user-agent': 'Welluna-SSR/1.0',
  accept: 'application/json',
});

/**
 * The same, for a response that is not JSON.
 *
 * `accept: application/json` on a request for an image or a PDF would be a lie, and some
 * servers honour it by refusing.
 */
export const SSR_FETCH_USER_AGENT = 'Welluna-SSR/1.0';
