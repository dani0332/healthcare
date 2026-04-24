import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { SymptomsPageClient, type SymptomRow } from "@/components/symptoms/symptoms-page-client";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { formatLocalYmd, parseLocalDate } from "@/lib/parse-local-date";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatGroupDate(ymd: string) {
  const d = parseLocalDate(ymd);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

export default async function SymptomsPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/symptoms");
  const profileId = active.id;

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const since = new Date();
  since.setDate(since.getDate() - 30);
  const { data: rows } = await supabase
    .from("symptom_journal")
    .select("id, symptom, severity, duration, notes, occurred_at, photo_path")
    .eq("profile_id", profileId)
    .gte("occurred_at", since.toISOString())
    .order("occurred_at", { ascending: false });

  const list = (rows ?? []) as SymptomRow[];
  const byDay = new Map<string, SymptomRow[]>();
  for (const r of list) {
    const ymd = formatLocalYmd(new Date(r.occurred_at));
    if (!byDay.has(ymd)) byDay.set(ymd, []);
    byDay.get(ymd)!.push(r);
  }
  const grouped = Array.from(byDay.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([ymd, items]) => ({
      ymd,
      dateLabel: formatGroupDate(ymd),
      items: items.sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime()),
    }));

  const distinctSymptoms = Array.from(new Set(list.map((r) => r.symptom).filter(Boolean))).sort((a, b) => a.localeCompare(b));

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">
          ← Dashboard
        </Link>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Journal</p>
          <h1 className="font-display text-3xl font-medium text-[#1A2E22]">Symptoms for {profile.full_name as string}</h1>
        </header>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <div className="mt-8">
          <SymptomsPageClient
            profileId={profileId}
            profileName={(profile.full_name as string) ?? "Profile"}
            grouped={grouped}
            distinctSymptoms={distinctSymptoms}
          />
        </div>
      </div>
    </main>
  );
}
