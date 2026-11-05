'use client';

import Link from 'next/link';
import { authRoutes } from '@/lib/routes';
import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { trackEvent } from '@/lib/analytics';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { profileRoutes } from '@/lib/routes';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';

/** Mirrors `PLAN_LIMIT_ERROR_CODE` in the backend's entitlements service. */
export const PLAN_LIMIT_ERROR_CODE = 'plan_limit_reached';

export type PlanLimitFeature = 'profiles' | 'circle_members' | 'medications' | 'storage';

export type PlanLimitDetails = {
  code: typeof PLAN_LIMIT_ERROR_CODE;
  feature: PlanLimitFeature;
  limit: number | null;
  current: number;
  message: string;
};

const FEATURE_TITLES: Record<PlanLimitFeature, string> = {
  profiles: 'Add another care profile',
  circle_members: 'Invite another circle member',
  medications: 'Track another medication',
  storage: 'Upload this file',
};

/**
 * Reads a plan-limit refusal out of whatever an API call rejected with.
 *
 * Returns null for every other failure, so callers can use it as the test for "was this a
 * plan limit?" without first knowing the error's shape. Nest nests the payload under `data`
 * through the axios base query, but a thrown `ApiError` carries it on `payload`, and a bare
 * fetch leaves it at the top level — all three are checked rather than guessed at.
 */
export function readPlanLimit(error: unknown): PlanLimitDetails | null {
  if (!error || typeof error !== 'object') {
    return null;
  }

  const record = error as { data?: unknown; payload?: unknown; code?: unknown };
  for (const candidate of [record.data, record.payload, error]) {
    if (candidate && typeof candidate === 'object' && (candidate as { code?: string }).code === PLAN_LIMIT_ERROR_CODE) {
      return candidate as PlanLimitDetails;
    }
  }

  return null;
}

type PlanLimitContextValue = {
  /** Opens the dialog if `error` is a plan-limit refusal. Returns whether it handled it. */
  handle: (error: unknown) => boolean;
};

const PlanLimitContext = createContext<PlanLimitContextValue>({ handle: () => false });

/**
 * Turns a plan-limit 403 into an upgrade prompt instead of an error toast.
 *
 * Hitting a plan limit is not a failure — it is the product working as sold, and the moment
 * someone is most likely to pay. Showing it as a red error says "something went wrong" about
 * the one interaction that should say "here is what you get for upgrading".
 *
 * Provided once near the root so any screen can call `handle(error)` in its catch block
 * without wiring its own modal.
 */
export function PlanLimitProvider({ children }: { children: React.ReactNode }) {
  const [details, setDetails] = useState<PlanLimitDetails | null>(null);

  const handle = useCallback((error: unknown) => {
    const limit = readPlanLimit(error);
    if (!limit) {
      return false;
    }

    setDetails(limit);
    // Which allowance people run into, and how often, is the clearest signal of whether the
    // plan boundaries are in the right place.
    trackEvent('plan_limit_reached', { limit: limit.feature });
    return true;
  }, []);

  const value = useMemo(() => ({ handle }), [handle]);

  return (
    <PlanLimitContext.Provider value={value}>
      {children}
      {details ? <PlanLimitDialog details={details} onClose={() => setDetails(null)} /> : null}
    </PlanLimitContext.Provider>
  );
}

export function usePlanLimit() {
  return useContext(PlanLimitContext);
}

function PlanLimitDialog({ details, onClose }: { details: PlanLimitDetails; onClose: () => void }) {
  const usage =
    details.limit === null
      ? null
      : details.feature === 'storage'
        ? `${details.current} MB of ${details.limit} MB used`
        : `${details.current} of ${details.limit} used`;

  /**
   * Which profiles are using the allowance.
   *
   * "Your plan includes 2 care profiles" is unarguable and no use to somebody who believes
   * they have one. Naming them settles it: either the count is right and they had forgotten
   * a profile, or there is one they did not create and can now see and delete.
   */
  const user = useAppSelector(selectAuthUser);
  const { data: profiles } = useGetProfilesQuery(undefined, { skip: details.feature !== 'profiles' });
  // Owned, not merely accessible: a profile shared with this account is counted against
  // whoever owns it, so listing those here would name profiles that are not the reason.
  const ownedProfiles = (profiles ?? []).filter((profile) => profile.ownerId === user?.id);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plan-limit-title"
      // Clicking the backdrop dismisses, matching every other modal in the app. The dialog
      // itself stops propagation so a click inside does not close it.
      onClick={onClose}
    >
      <div className="w-full max-w-md rounded-2xl border border-[#DDE7E1] bg-white p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c45c4a]">Not in your plan</p>
        <h2 id="plan-limit-title" className="mt-2 font-display text-xl text-[#1A2E22]">
          {FEATURE_TITLES[details.feature]}
        </h2>

        <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{details.message}</p>

        {usage ? (
          <p className="mt-3 rounded-lg bg-[#F5F8F6] px-3 py-2 text-sm font-medium text-[#5C6D5F]">{usage}</p>
        ) : null}

        {details.feature === 'profiles' && ownedProfiles.length > 0 ? (
          <div className="mt-3 rounded-lg border border-[#E6EDEB] px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#789087]">Using your allowance</p>
            <ul className="mt-2 space-y-1">
              {ownedProfiles.map((profile) => (
                <li key={profile.id} className="flex items-center justify-between gap-3 text-sm text-[#1A2E22]">
                  <span className="truncate">{profile.fullName}</span>
                  <Link
                    href={profileRoutes.edit(profile.id)}
                    onClick={onClose}
                    className="shrink-0 text-xs font-semibold text-[#108135] hover:underline"
                  >
                    Open
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <Link
            // Settings, not the marketing site: the plan comparison opens as a dialog there,
            // so the whole upgrade path stays inside the app. `?plans=open` is what opens it
            // -- this was `#subscription`, and no element on the page had that id, so the
            // button landed at the top of Settings and appeared to do nothing.
            href={`${authRoutes.settings}?plans=open`}
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[#108135] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D6D2D]"
          >
            See plans
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7]"
          >
            Not now
          </button>
        </div>
      </div>
    </div>
  );
}
