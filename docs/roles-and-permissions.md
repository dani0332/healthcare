# Roles and permissions

How access to a care profile is decided, what the matrix offers, and what it deliberately
does not.

## The model

**Permission keys are code-owned constants; roles are database rows.** The same split the
admin console already makes. A profile owner composes roles out of the keys in
[`backend/src/modules/profiles/profile-permissions.ts`](../backend/src/modules/profiles/profile-permissions.ts)
but cannot invent one, so an unrecognised string in a stored role grants nothing rather than
becoming a permission no guard checks. Stored roles outlive the code that wrote them, so a
role still naming a removed module degrades to "not granted" instead of throwing on every
request that member makes.

Every role row belongs to **one** profile. The built-in roles — Admin, Editor, Caregiver,
Viewer — live in code, and a row carrying one of their slugs is that profile's override of
what it grants. There is deliberately no cross-profile row: one family editing what "Editor"
means must not change it for every other family on the platform.

**Ownership is not a role.** The owner has everything, always, and it cannot be edited or
granted away. Otherwise an owner could lock themselves out of their own relative's records
with no way back, which is the profile-level version of the admin lockout this project has
already been bitten by.

## Resolution order

One implementation, in
[`profile-role.resolver.ts`](../backend/src/modules/profiles/profile-role.resolver.ts), used
by all three callers — the coarse gates in `ProfilesService`, the fine-grained checks in
`ProfilePermissionsService`, and the profile list, which answers it for several profiles in
one query:

1. The role row the member is assigned, if it still exists.
2. That profile's override of the built-in role their legacy `role` enum names.
3. The built-in role's code defaults.

Step 2 is the one that is easy to miss. Nobody invited before roles existed carries a
`role_id`, so without it an owner who edits what Editor grants changes nothing for the
editors they already have. A member whose assigned row has been deleted falls through to
step 2 rather than being locked out.

A member is stored as **the enum alone** when given a built-in role, and as a `role_id` plus
the closest enum when given a custom one. That is why editing a built-in role reaches
everyone on it, and why the code that still reads `member.role` — the invite email, the admin
console's member list — degrades sensibly for a custom role.

## Enforcement

Every endpoint names the permission it needs. `requireProfilePermission(userId, profileId,
key)` replaced the two coarse gates at 61 call sites across 13 modules, so logging a dose is
`medications.add` and deleting a prescription is `medications.delete`. The care feed and its
WebSocket path each had their own copy of the role-name comparison; both ask the matrix now,
which is what lets a custom role reach the feed at all.

In the browser, `useProfilePermissions` and `PermissionGate` hide the controls a role cannot
use. **While the answer is in flight, `can()` returns true**: starting from false would flash
a stripped-down page at the owner of every profile on every navigation, and starting from true
costs at worst one refused click if the request fails. The server is the thing that decides,
not this.

Role changes are written to the audit log as `create_profile_role`, `update_profile_role`,
`reset_profile_role` and `delete_profile_role`, with the permission list and the number of
members affected.

## The matrix

Rows are areas of the app, columns are what can be done to them. A box is only drawn where the
module genuinely performs that action, so the grid is deliberately ragged.

| Area | Actions |
| --- | --- |
| Dashboard | View |
| Care profile | View, Edit |
| Appointments | View, Add, Edit, Delete |
| Care tasks | View, Add, Edit, Delete |
| Health vitals | View, Add, Edit, Delete |
| Medications | View, Add, Edit, Delete |
| Symptoms | View, Add, Edit, Delete |
| Documents | View, Upload, Edit, Delete |
| Messages | Send |
| Care updates | View, Post, Pin / moderate / manage the public page |
| Care circle | View, Invite, Edit, Remove |
| Caregiver check-in | View, Add, Edit |
| Preventive care | View, Add, Edit, Delete |
| Bills and payments | View, Add, Edit, Delete |
| Contacts | View, Add, Edit, Delete |
| LunaTag emergency card | View, Edit |

Adding a module means adding it here with the actions it genuinely supports, and checking the
key at the endpoints that perform them. **Do not add an action a module cannot do** — an
unenforceable permission in the matrix is worse than an absent one, because the owner ticks it
and believes something.

### Deviations from the requested list, and why

The client's own note asked that the final matrix follow the actual Welluna modules rather
than copy the reference product. Four requested entries are therefore absent or reduced:

- **Audit Logs — View.** `GET /audit-log` returns the signed-in user's own activity and is
  scoped to their account, not to a profile. There is no per-profile audit endpoint to gate.
- **Data Export — Export.** `GET /users/me/export` selects on `owner_id`. A care circle member
  cannot export anyone else's profile through it at all, with or without a tick box.
- **Messages — View and Delete.** Reduced to **Send**. A conversation belongs to the two
  people in it rather than to a care profile, so there is no per-profile read to gate, and
  deleting is already limited to your own messages. Send *is* decided per profile and is
  enforced: starting a conversation requires the sender to hold `messages.add` on at least one
  care profile they share with the recipient. Sharing a circle was already the condition; this
  is where the permission belongs.
- **Care profile — Add and Delete.** Reduced to **View and Edit**. Creating a profile is an
  account-level action gated by the subscription allowance, and deleting one is owner-only.
  Neither is something one member can be granted on another's profile.

**Care updates** was added, because the care feed and its public well-wishes page are real
Welluna modules with real endpoints and were not on the requested list.

## What changed for existing members

No backfill. `care_circle_members.role_id` is nullable and left null, so nobody is removed
from a circle and every member resolves through their existing enum. Backfilling would only
have been a second place for the mapping to drift.

Their access is not identical, though, and pretending otherwise would be worse than saying so.
The old model had one write flag: admin, editor and caregiver could all do every write, and
only an admin could manage the circle. The built-in roles now mean what their names say:

| Role | Change |
| --- | --- |
| Admin | None. Still everything. |
| Editor | No longer edits bills, and cannot delete another person's message. |
| Caregiver | Logs day-to-day care — doses, vitals, symptoms, check-ins, tasks, documents, appointments, and marking a screening done — but no longer restructures the record or sees billing. |
| Viewer | None. Read-only, and may still message the care team. |

**Access only ever narrows; nobody gains anything.** An owner can widen any built-in role
again from Settings → Roles & permissions, which is the point of the feature.

## Where it lives

| Concern | File |
| --- | --- |
| Permission vocabulary and built-in roles | `backend/src/modules/profiles/profile-permissions.ts` |
| Resolution order | `backend/src/modules/profiles/profile-role.resolver.ts` |
| Role management and the fine-grained check | `backend/src/modules/profiles/profile-permissions.service.ts` |
| API | `backend/src/modules/profiles/profile-roles.controller.ts` |
| Schema | `backend/src/database/migrations/1750800000000-AddProfileRoles.ts` |
| Tests | `backend/src/modules/profiles/profile-permissions.spec.ts` |
| Matrix UI | `frontend/src/components/circle/roles-permissions-panel.tsx` |
| Browser-side checks | `frontend/src/lib/use-profile-permissions.ts`, `frontend/src/components/shared/permission-gate.tsx` |

## API

All under `/api/v1/profiles/:profileId/roles`, authenticated, and resolved through the
profile's own access check so a member cannot read or edit the roles of a profile they are not
on.

| Method | Path | Needs | Returns |
| --- | --- | --- | --- |
| GET | `/` | `circle.view` | The modules and every role on this profile, with its permissions and the code defaults for built-in ones |
| GET | `/me` | membership | What the signed-in user holds on this profile |
| POST | `/` | `circle.edit` | Creates a custom role with nothing granted |
| PUT | `/:slug` | `circle.edit` | Replaces what a role grants; a built-in role is stored on first edit |
| DELETE | `/:slug` | `circle.edit` | Deletes a custom role, or resets a built-in one to its defaults |

Assigning a role happens through the existing care circle endpoints, which now accept
`roleSlug` alongside the legacy `role`.
