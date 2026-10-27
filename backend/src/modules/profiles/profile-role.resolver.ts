import { In, Repository } from 'typeorm';
import { ProfileRoleEntity } from './entities/profile-role.entity';
import {
  filterKnownProfilePermissions,
  permissionsForSystemRole,
  SYSTEM_PROFILE_ROLES,
} from './profile-permissions';

export type ResolvedMemberRole = {
  roleId: string | null;
  slug: string;
  name: string | null;
  permissions: string[];
};

export type MemberRoleRef = { role: unknown; roleId?: string | null };

/**
 * What one care circle member may do, given the role rows that could apply to them.
 *
 * Resolution order:
 *
 * 1. the role row they are assigned, if it still exists;
 * 2. that profile's override of the built-in role their legacy enum names;
 * 3. the built-in role's code defaults.
 *
 * Three call sites ask this question — the coarse gates in `ProfilesService`, the
 * fine-grained checks in `ProfilePermissionsService`, and the profile list, which answers it
 * for several profiles at once — so the order lives here rather than in all three. Step 2 is
 * the one that is easy to miss: without it, an owner who edits what Editor grants changes
 * nothing for the members who have been editors all along, because none of them carries a
 * `role_id`.
 */
export function pickMemberRole(
  candidates: readonly ProfileRoleEntity[],
  profileId: string,
  member: MemberRoleRef,
): ResolvedMemberRole {
  if (member.roleId) {
    const assigned = candidates.find((row) => row.id === member.roleId);
    if (assigned) {
      return {
        roleId: assigned.id,
        slug: assigned.slug,
        name: assigned.name,
        permissions: filterKnownProfilePermissions(assigned.permissions ?? []),
      };
    }
    // The row was deleted under them. Fall through to the enum rather than locking them out.
  }

  const slug = String(member.role ?? '');
  const definition = SYSTEM_PROFILE_ROLES.find((role) => role.slug === slug);
  const override = definition
    ? candidates.find((row) => row.profileId === profileId && row.slug === slug)
    : undefined;

  if (override) {
    return {
      roleId: override.id,
      slug,
      name: override.name || definition?.name || null,
      permissions: filterKnownProfilePermissions(override.permissions ?? []),
    };
  }

  return {
    roleId: null,
    slug,
    name: definition?.name ?? null,
    permissions: permissionsForSystemRole(slug),
  };
}

/** `pickMemberRole` for a single member, fetching only the rows that could apply. */
export async function resolveMemberRole(
  roleRepository: Repository<ProfileRoleEntity>,
  profileId: string,
  member: MemberRoleRef,
): Promise<ResolvedMemberRole> {
  const slug = String(member.role ?? '');
  const candidates = await roleRepository.find({
    where: [...(member.roleId ? [{ id: member.roleId }] : []), { profileId, slug }],
  });

  return pickMemberRole(candidates, profileId, member);
}

/**
 * `pickMemberRole` across several profiles in one query, for the profile list.
 *
 * Returns a lookup keyed by profile id. Profiles the user owns are not included: ownership
 * is not a role and is answered before this is called.
 */
export async function resolveMemberRoles(
  roleRepository: Repository<ProfileRoleEntity>,
  members: ReadonlyMap<string, MemberRoleRef>,
): Promise<Map<string, ResolvedMemberRole>> {
  const profileIds = [...members.keys()];
  const assignedRoleIds = [...members.values()]
    .map((member) => member.roleId)
    .filter((roleId): roleId is string => Boolean(roleId));

  const candidates =
    profileIds.length === 0
      ? []
      : await roleRepository.find({
          where: [
            { profileId: In(profileIds) },
            ...(assignedRoleIds.length > 0 ? [{ id: In(assignedRoleIds) }] : []),
          ],
        });

  return new Map(
    [...members.entries()].map(([profileId, member]) => [profileId, pickMemberRole(candidates, profileId, member)]),
  );
}
