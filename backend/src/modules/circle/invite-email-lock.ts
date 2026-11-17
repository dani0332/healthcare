import { maskEmail } from '../../common/mask-email';

/**
 * The one sentence every refusal of a forwarded invitation says.
 *
 * An invite link travels: it is forwarded, pasted into a family thread, opened on a shared
 * machine. Whoever opens it has to be told which address the invitation is for, and told
 * the same thing whether they are signing up, signing in, or already signed in as somebody
 * else -- three different wordings for one rule reads like three different rules.
 *
 * The address is masked. Naming it in full would turn every forwarded link into a
 * disclosure of the invitee's email; the first character and the domain are enough for the
 * right person to recognise their own.
 */
export function invitedEmailLockMessage(invitedEmail: string) {
  return `This invitation was sent to ${maskEmail(invitedEmail)}. Please sign up or sign in with that email to accept.`;
}
