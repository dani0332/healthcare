/**
 * Who is acting, from either of the two identity tables.
 *
 * Every service method takes one of these rather than a bare id, because "is this person
 * allowed to read this thread" has a different answer for an admin than for a caregiver,
 * and a plain uuid cannot say which table it came from.
 */
export type MessagingIdentity =
  | { kind: 'user'; id: string; name: string; email: string }
  | { kind: 'admin'; id: string; name: string; email: string };

export type MessagingAuditContext = {
  ipAddress: string | null;
  userAgent: string | null;
};

/** How a participant is addressed from the outside. */
export type ParticipantRef = { kind: 'user' | 'admin'; id: string };

export function identityRef(identity: MessagingIdentity): ParticipantRef {
  return { kind: identity.kind, id: identity.id };
}

export function refKey(ref: ParticipantRef) {
  return `${ref.kind === 'admin' ? 'a' : 'u'}:${ref.id}`;
}

/**
 * The fingerprint stored in `conversations.direct_key`.
 *
 * Sorted, so the same pair produces the same key regardless of who started the thread —
 * which is the whole point: without the sort, A messaging B and B messaging A would create
 * two threads that each hold half of the conversation.
 */
export function directKeyFor(first: ParticipantRef, second: ParticipantRef) {
  return [refKey(first), refKey(second)].sort().join('|');
}
