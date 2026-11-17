'use client';

import type { ReactNode } from 'react';
import { useProfilePermissions } from '@/lib/use-profile-permissions';

/**
 * Renders its children only where the user holds the permission on the care profile.
 *
 * For the controls that start an action — add, upload, invite, delete. The server checks the
 * same key, so this is about not offering something that would be refused, rather than being
 * the thing that stops it.
 */
export function PermissionGate({
  permission,
  profileId,
  fallback = null,
  children,
}: {
  /** One key, or several where any of them is enough. */
  permission: string | string[];
  profileId?: string | null;
  fallback?: ReactNode;
  children: ReactNode;
}) {
  const { canAny } = useProfilePermissions(profileId);
  const required = Array.isArray(permission) ? permission : [permission];

  return canAny(...required) ? <>{children}</> : <>{fallback}</>;
}
