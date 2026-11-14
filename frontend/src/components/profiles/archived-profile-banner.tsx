'use client';

import Link from 'next/link';
import { authRoutes, reportRoutes } from '@/lib/routes';

type Props = {
  profileId: string;
  profileName: string;
  /** Whether the person looking is the account holder, who can act on it. */
  canManageBilling?: boolean;
};

/**
 * Why everything on this profile is read-only.
 *
 * An archived profile strips its write permissions on the server, so every control on the
 * page is already disabled. Without this the screen is simply broken-looking: buttons that
 * do nothing, saves that fail, and no explanation anywhere. The record is intact — that is
 * the point of archiving rather than deleting — so the banner says so, offers the printable
 * copy, and points at the one thing that brings it back.
 */
export function ArchivedProfileBanner({ profileId, profileName, canManageBilling = true }: Props) {
  return (
    <div
      role="status"
      className="mb-4 rounded-2xl border border-[#E0D5C0] bg-[#FBFAF6] p-4 sm:p-5"
      data-testid="archived-profile-banner"
    >
      <p className="text-sm font-semibold text-[#7A6A4F]">{profileName} is archived</p>
      <p className="mt-1 text-sm leading-6 text-[#8A7A5F]">
        Your plan covers fewer care profiles than you have, so this one is read-only for now. Nothing has been
        deleted — every document, medication and appointment is still here, and it all comes back the moment you
        move to a larger plan.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link
          href={`${reportRoutes.list}?profileId=${encodeURIComponent(profileId)}`}
          className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#DCE4DE] bg-white px-3 text-xs font-semibold text-[#16803B] transition hover:bg-[#EBF4EE]"
        >
          Printable report
        </Link>
        {canManageBilling ? (
          <Link
            href={`${authRoutes.settings}?plans=open`}
            className="inline-flex min-h-9 items-center justify-center rounded-lg bg-[#108135] px-3 text-xs font-semibold text-white transition hover:bg-[#0D6D2D]"
          >
            Change plan
          </Link>
        ) : null}
      </div>
    </div>
  );
}
