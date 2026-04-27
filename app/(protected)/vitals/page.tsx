import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { VitalsPageClient } from "@/components/vitals/vitals-page-client";
import { createClient } from "@/lib/supabase/server";
import type { VitalRow } from "@/lib/health/vitals-stats";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { getLabels } from "@/lib/mode-labels";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function VitalsPage({ searchParams }: Props) {
  const q = await searchParams;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profileRows } = await supabase
    .from("care_profiles")
    .select("id, full_name, date_of_birth")
    .eq("owner_id", user.id)
    .order("full_name", { ascending: true });

  const profiles = (profileRows ?? []).map((p) => ({
    id: p.id as string,
    full_name: p.full_name as string,
    date_of_birth: (p.date_of_birth as string | null) ?? null,
  }));

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/vitals");
  const profileId = active.id;

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id, is_self")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) {
    redirect("/dashboard");
  }
  const safeProfile = profile as { full_name: string; is_self?: boolean | null };
  const profileName = safeProfile.full_name ?? "Profile";
  const firstName = profileName.trim().split(/\s+/)[0] ?? "Profile";
  const labels = getLabels({
    firstName,
    isSelf: Boolean(safeProfile.is_self),
  });

  const since = new Date();
  since.setDate(since.getDate() - 45);
  const { data: vitalRows } = await supabase
    .from("health_vitals")
    .select(
      "id, vital_type, measured_at, systolic, diastolic, heart_rate, blood_sugar_value, blood_sugar_unit, blood_sugar_context, weight_value, weight_unit, temperature_value, temperature_unit, oxygen_saturation, notes, logged_by, logged_by_name",
    )
    .eq("profile_id", profileId)
    .gte("measured_at", since.toISOString())
    .order("measured_at", { ascending: false });

  const vitals = (vitalRows ?? []) as VitalRow[];

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">
            ← Dashboard
          </Link>
          <Link
            href={`/report?profileId=${encodeURIComponent(profileId)}`}
            className="inline-flex items-center rounded-full border border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition-colors hover:bg-[#EBF4EE]"
          >
            Share with doctor
          </Link>
        </div>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Health</p>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            {labels.vitals}
          </h1>
        </header>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <div className="mt-8">
          <VitalsPageClient
            profileId={profileId}
            profileName={profileName}
            vitals={vitals}
            currentUserId={user.id}
            emptyMessage={labels.vitalsEmpty}
            isSelf={Boolean(safeProfile.is_self)}
            firstName={firstName}
          />
        </div>
      </div>
    </main>
  );
}
