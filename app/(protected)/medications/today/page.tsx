import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DoseTracker } from "@/components/medications/dose-tracker";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import {
  adherenceForDay,
  adherenceStreakEndingOn,
  isFutureYmd,
  motivationalForStreak,
  type DoseRow,
  weekDatesContaining,
} from "@/lib/health/dose-adherence";
import { addDaysYmd, formatLocalYmd } from "@/lib/parse-local-date";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function dotClass(status: ReturnType<typeof adherenceForDay>, future: boolean) {
  if (future) return "bg-[#C9C3BC]";
  if (status === "full") return "bg-[#7BAE8A]";
  if (status === "partial") return "bg-[#E8B86D]";
  return "bg-[#E24B4A]";
}

export default async function MedicationsTodayPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/medications/today");
  const profileId = active.id;

  const { data: profile, error: profileErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (profileErr || !profile || profile.owner_id !== user.id) {
    redirect("/medications");
  }

  const today = new Date();
  const todayYmd = formatLocalYmd(today);
  const week = weekDatesContaining(today);

  const { data: medRows } = await supabase
    .from("medications")
    .select("id, name, dosage, frequency, is_active")
    .eq("profile_id", profileId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  const medications = (medRows ?? []).map((m) => ({
    id: m.id as string,
    name: m.name as string,
    dosage: (m.dosage as string | null) ?? null,
    frequency: (m.frequency as string | null) ?? null,
  }));

  const medIds = medications.map((m) => m.id);

  const streakStart = addDaysYmd(todayYmd, -120);
  const { data: doseRows } = await supabase
    .from("medication_doses")
    .select("medication_id, scheduled_date, taken, skip_reason, taken_at")
    .eq("profile_id", profileId)
    .gte("scheduled_date", streakStart)
    .lte("scheduled_date", todayYmd);

  const doses = (doseRows ?? []) as DoseRow[];

  const weekDoses = doses.filter((d) => d.scheduled_date >= week[0] && d.scheduled_date <= week[6]);

  const todayDoses = doses.filter((d) => d.scheduled_date === todayYmd);

  const allTakenToday = medIds.length > 0 && medIds.every((id) => doses.find((d) => d.medication_id === id && d.scheduled_date === todayYmd)?.taken === true);

  const streak = adherenceStreakEndingOn(todayYmd, todayYmd, medIds, doses);
  const message = motivationalForStreak(streak, allTakenToday);

  const elderName = (profile.full_name as string) ?? "them";

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <Link
          href={`/medications?profileId=${encodeURIComponent(profileId)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] hover:text-[#1A2E22]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to medications
        </Link>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <header className="mt-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Today</p>
          <h1 className="font-display mt-1 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">Today&apos;s medications</h1>
          <p className="mt-2 text-[#5C6D5F]">For {elderName}</p>
        </header>

        <section
          className={`mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-6 ${
            allTakenToday && medIds.length > 0 ? "border-[#7BAE8A]/50 ring-1 ring-[#7BAE8A]/25" : ""
          }`}
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-3xl" aria-hidden>
              {allTakenToday && medIds.length > 0 ? "🔥" : "✨"}
            </span>
            <div>
              <p className={`font-display text-2xl font-medium ${allTakenToday && medIds.length > 0 ? "text-[#2d5c3d]" : "text-[#1A2E22]"}`}>
                {medIds.length === 0 ? "No medications" : `${streak} day streak`}
              </p>
              <p className="mt-1 text-sm text-[#5C6D5F]">{message}</p>
            </div>
          </div>

          <div className="mt-6">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">This week</p>
            <div className="mt-3 flex justify-between gap-1 sm:gap-2">
              {week.map((ymd) => {
                const future = isFutureYmd(ymd, todayYmd);
                const status = adherenceForDay(ymd, todayYmd, medIds, weekDoses);
                const d = new Date(`${ymd}T12:00:00`);
                const label = d.toLocaleDateString(undefined, { weekday: "short" });
                return (
                  <div key={ymd} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[10px] font-medium uppercase text-[#8A9A8D]">{label}</span>
                    <span
                      className={`h-3.5 w-3.5 rounded-full ${dotClass(status, future)}`}
                      title={future ? "Upcoming" : status === "full" ? "All taken" : status === "partial" ? "Some taken" : "None taken"}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <div className="mt-8">
          <DoseTracker
            profileId={profileId}
            scheduledDate={todayYmd}
            medications={medications}
            initialDoses={todayDoses.map((d) => ({
              medication_id: d.medication_id,
              taken: d.taken,
              skip_reason: d.skip_reason,
              taken_at: d.taken_at,
              notes: null,
            }))}
          />
        </div>
      </div>
    </main>
  );
}
