'use client';

import Link from 'next/link';
import { useCallback } from 'react';
import { usePlanLimit } from '@/components/subscription/plan-limit-dialog';
import { profileRoutes } from '@/lib/routes';
import { useGetPlanUsageQuery } from '@/store/api/subscriptionApi';
import { useAccountRole } from '@/lib/use-account-role';

/**
 * One gate for "add a care profile", used by every entry point that offers it.
 *
 * The server already refuses to create a profile past the plan's allowance, so this is not
 * the security boundary — it is the difference between finding out now and finding out
 * after filling in a form. Profiles can be started from the sidebar switcher, the Care
 * Profiles page, Settings, and a dozen empty states, and gating each one separately is how
 * they drift apart.
 *
 * The hook reports the allowance; `AddProfileLink` is the ordinary case of a link that
 * either navigates or raises the upgrade prompt instead.
 */
export function useAddProfileGate() {
  const { data: planUsage } = useGetPlanUsageQuery();
  const { handle: handlePlanLimit } = usePlanLimit();
  // A caregiver has no allowance of their own to spend: they are on the account holder's
  // plan, and the server refuses a create from them whatever this says.
  const { isCaregiver } = useAccountRole();

  const limit = planUsage?.limits.maxProfiles ?? null;
  const current = planUsage?.usage.profiles ?? 0;

  // Only a blocker when limits are actually being applied. With enforcement off the server
  // would allow the profile, so refusing here would be the interface inventing a rule.
  const atLimit = planUsage?.enforced === true && limit !== null && current >= limit;

  /**
   * Raises the upgrade prompt and reports whether it handled the click.
   *
   * The payload is shaped like the server's refusal so the dialog reads identically whether
   * the limit was caught here or on submit.
   */
  const blockIfAtLimit = useCallback(() => {
    if (!atLimit) return false;

    handlePlanLimit({
      data: {
        code: 'plan_limit_reached',
        feature: 'profiles',
        limit,
        current,
        message: `Your plan includes ${limit} care profile${limit === 1 ? '' : 's'}. Upgrade to add another.`,
      },
    });
    return true;
  }, [atLimit, current, handlePlanLimit, limit]);

  return {
    atLimit,
    limit,
    current,
    enforced: planUsage?.enforced ?? false,
    blockIfAtLimit,
    /** Caregivers do not add care profiles; the account holder does. */
    isCaregiver,
  };
}

/**
 * A link to the create-profile form that stops at the plan limit.
 *
 * Deliberately still a link rather than a disabled button: the destination is real for
 * anyone under their allowance, and a dead control tells someone nothing about why.
 */
export function AddProfileLink({
  className,
  children,
  href = profileRoutes.create,
}: {
  className?: string;
  children: React.ReactNode;
  href?: string;
}) {
  const { atLimit, blockIfAtLimit, isCaregiver } = useAddProfileGate();

  // Nothing at all for a caregiver. The plan limit is a "not yet" worth showing an upgrade
  // for; this is a "not yours", and offering it would be offering something the account
  // cannot be given.
  if (isCaregiver) return null;

  return (
    <Link
      href={href}
      aria-disabled={atLimit || undefined}
      onClick={(event) => {
        if (blockIfAtLimit()) event.preventDefault();
      }}
      className={className}
    >
      {children}
    </Link>
  );
}
