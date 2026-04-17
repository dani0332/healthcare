import { redirect } from "next/navigation";

export type CareProfilePickerRow = {
  id: string;
  full_name: string;
  date_of_birth: string | null;
};

/**
 * Picks the active care profile from URL ?profileId= and the user's profiles.
 * - 0 profiles → redirect to /dashboard
 * - 1 profile → always that profile (query ignored)
 * - 2+ profiles → must match query; else redirect to `redirectPath?profileId=<first>`
 */
export function resolveActiveProfileOrRedirect(
  profiles: CareProfilePickerRow[],
  queryProfileId: string | undefined,
  redirectPath: string,
): CareProfilePickerRow {
  if (profiles.length === 0) {
    redirect("/dashboard");
  }
  if (profiles.length === 1) {
    return profiles[0]!;
  }
  const trimmed = queryProfileId?.trim() ?? "";
  const match = profiles.find((p) => p.id === trimmed);
  if (match) return match;
  const first = profiles[0]!;
  redirect(`${redirectPath}?profileId=${encodeURIComponent(first.id)}`);
}
