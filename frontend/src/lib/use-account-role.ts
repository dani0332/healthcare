'use client';

import { useGetCurrentSubscriptionQuery } from '@/store/api/subscriptionApi';

/**
 * Whether this account is a caregiver on somebody else's plan, or the one paying for it.
 *
 * The server decides, and says so in `access_state`: `covered_by_account_holder` means the
 * account belongs to a care circle somebody else owns and owns no care profile of its own.
 * Nothing here re-derives that from roles or profile lists -- two places working it out
 * separately is how a caregiver ends up seeing a Cancel subscription button on one screen
 * and not another.
 *
 * `isLoading` matters to callers: rendering plan controls while the answer is unknown shows
 * them to a caregiver for a moment, which is the thing being removed.
 */
export function useAccountRole() {
  const { data: subscription, isLoading } = useGetCurrentSubscriptionQuery();

  const isCaregiver = subscription?.access_state === 'covered_by_account_holder';

  return {
    /** On somebody else's plan: no billing, no new care profiles, no plan management. */
    isCaregiver,
    /** The person who pays, and the only one who may manage the subscription. */
    isAccountHolder: !isLoading && !isCaregiver,
    isLoading,
  };
}
