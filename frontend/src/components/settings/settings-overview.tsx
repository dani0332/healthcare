'use client';

import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { SettingsNewLayout } from './settings-new-layout';

/**
 * The Settings page.
 *
 * This file used to render the current layout and then, under a heading that literally read
 * "Old Layout", the whole previous settings page again — two account sections, two sets of
 * care-profile controls, two subscription panels. Everything that only existed on the old
 * one (the display-name editor, the care profiles list, the audit log link, the data export,
 * account deletion, and the password form behind a button that did nothing) has moved into
 * the current layout, so there is one of each again.
 */
export function SettingsOverview() {
  const user = useAppSelector(selectAuthUser);
  const { data: profiles = [] } = useGetProfilesQuery();

  return (
    <main className="-mx-4 -my-6 min-h-full bg-white px-4 pb-12 pt-6 sm:-mx-6 sm:px-6 sm:pb-16 sm:pt-8 lg:-mx-6">
      <div className="mx-auto w-full max-w-none">
        <SettingsNewLayout user={user} profiles={profiles} />
      </div>
    </main>
  );
}
