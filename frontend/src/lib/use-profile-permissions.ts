'use client';

import { useCallback, useMemo } from 'react';
import { useGetMyProfileAccessQuery } from '@/store/api/profileRolesApi';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfileId } from '@/store/slices/profileSlice';

/**
 * What the signed-in user may do on a care profile.
 *
 * The server is the authority — every endpoint checks the same permission — so this exists to
 * stop the app offering buttons that would only come back refused.
 *
 * **While the answer is in flight, `can()` returns true.** Starting from false would flash
 * a stripped-down page at the owner of every profile on every navigation, and starting from
 * true costs nothing worse than a button that reports "your access does not allow that" in
 * the rare case the request fails. The same applies when the request errors: the app stays
 * usable and the server still refuses.
 */
export function useProfilePermissions(profileId?: string | null) {
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const resolvedProfileId = profileId ?? activeProfileId ?? '';
  const { data, isLoading, isError } = useGetMyProfileAccessQuery(resolvedProfileId, {
    skip: !resolvedProfileId,
  });

  const permissions = useMemo(() => new Set(data?.permissions ?? []), [data?.permissions]);
  const answered = Boolean(data);

  const can = useCallback(
    (permission: string) => (answered ? permissions.has(permission) : true),
    [answered, permissions],
  );

  /** True only where every one of them is held. */
  const canAll = useCallback(
    (...required: string[]) => required.every((permission) => can(permission)),
    [can],
  );

  /** True where any one of them is held. */
  const canAny = useCallback(
    (...required: string[]) => required.some((permission) => can(permission)),
    [can],
  );

  return {
    profileId: resolvedProfileId,
    can,
    canAll,
    canAny,
    isOwner: data?.isOwner ?? false,
    roleName: data?.roleName ?? null,
    canEdit: data?.canEdit ?? true,
    canManageCircle: data?.canManageCircle ?? false,
    /** False until the server has answered, so a caller can wait when it genuinely must. */
    answered,
    isLoading,
    isError,
  };
}
