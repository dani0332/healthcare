/**
 * An email address with enough of it hidden to be safe in a message anybody might see.
 *
 * `john@example.com` becomes `j***@example.com`. Used where a refusal has to say *which*
 * address is expected without printing it: an invitation link can be forwarded, so whoever
 * opens it is not necessarily the person it was sent to, and telling them the full address
 * would turn every forwarded link into a disclosure.
 *
 * The domain is kept. It is what lets the right person recognise their own address, and it
 * tells the wrong person nothing they could not guess from the company they work for.
 */
export function maskEmail(email: string | null | undefined) {
  const trimmed = email?.trim() ?? '';
  const at = trimmed.lastIndexOf('@');
  if (at < 1) return '';

  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at);

  // A single-character local part keeps none of itself: there would be nothing left to
  // recognise, and one character out of one is the whole thing.
  const visible = local.length > 1 ? local.slice(0, 1) : '';
  return `${visible}***${domain}`;
}
