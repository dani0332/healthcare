import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { CheckinForm } from "@/components/checkin/checkin-form";
import { EmptyCheckin } from "@/components/empty-states/EmptyCheckin";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { feelingEmoji, moodColor } from "@/lib/checkin/mood-color";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { addDaysYmd, formatLocalYmd } from "@/lib/parse-local-date";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type CheckinRow = {
  checkin_date: string;
  feeling_score: number;
  mood: string;
  notes: string | null;
};

export default async function CheckinPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/checkin");
  const profileId = active.id;

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const todayYmd = formatLocalYmd(new Date());
  const start7 = addDaysYmd(todayYmd, -6);

  const { data: todayRow } = await supabase
    .from("daily_checkins")
    .select("feeling_score, medications_taken, appetite, sleep_quality, mood, notes")
    .eq("profile_id", profileId)
    .eq("checkin_date", todayYmd)
    .maybeSingle();

  const { data: historyRows } = await supabase
    .from("daily_checkins")
    .select("checkin_date, feeling_score, mood, notes")
    .eq("profile_id", profileId)
    .gte("checkin_date", start7)
    .lte("checkin_date", todayYmd)
    .order("checkin_date", { ascending: false });

  const history = (historyRows ?? []) as CheckinRow[];

  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const monthEnd = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0);
  const monthStartYmd = formatLocalYmd(monthStart);
  const monthEndYmd = formatLocalYmd(monthEnd);

  const { data: monthRows } = await supabase
    .from("daily_checkins")
    .select("checkin_date, mood")
    .eq("profile_id", profileId)
    .gte("checkin_date", monthStartYmd)
    .lte("checkin_date", monthEndYmd);

  const moodByDay = Object.fromEntries((monthRows ?? []).map((r) => [r.checkin_date as string, r.mood as string]));

  const firstDow = monthStart.getDay();
  const daysInMonth = monthEnd.getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDow; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const elderName = (profile.full_name as string) ?? "them";

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">
          ← Dashboard
        </Link>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Daily</p>
          <h1 className="font-display text-3xl font-medium text-[#1A2E22]">Daily Check-in for {elderName}</h1>
        </header>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <div className="mt-8">
          <CheckinForm profileId={profileId} elderName={elderName} checkinDate={todayYmd} existing={todayRow ?? null} />
        </div>

        <section className="mt-10 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg text-[#1A2E22]">Last 7 days</h2>
          <ul className="mt-4 space-y-4">
            {history.length === 0 ? (
              <li>
                <EmptyCheckin />
              </li>
            ) : (
              history.map((h) => (
                <li key={h.checkin_date} className="flex gap-4 border-b border-[#F3EEE8] pb-4 last:border-0">
                  <div
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-2xl"
                    style={{ backgroundColor: `${moodColor(h.mood)}33` }}
                  >
                    {feelingEmoji(h.feeling_score)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">{h.checkin_date}</p>
                    <p className="text-sm font-medium text-[#1A2E22]">
                      Mood: <span style={{ color: moodColor(h.mood) }}>{h.mood}</span>
                    </p>
                    {h.notes?.trim() ? (
                      <p className="mt-1 line-clamp-2 text-sm text-[#5C6D5F]">{h.notes.trim()}</p>
                    ) : null}
                  </div>
                </li>
              ))
            )}
          </ul>
        </section>

        <section className="mt-8 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <h2 className="font-display text-lg text-[#1A2E22]">This month</h2>
          <p className="mt-1 text-xs text-[#8A9A8D]">Mood color per day</p>
          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-[#8A9A8D]">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {cells.map((day, idx) => {
              if (day == null) return <span key={`e-${idx}`} className="aspect-square" />;
              const ymd = formatLocalYmd(new Date(monthStart.getFullYear(), monthStart.getMonth(), day));
              const mood = moodByDay[ymd];
              const bg = mood ? moodColor(mood) : "#F3EEE8";
              const isToday = ymd === todayYmd;
              return (
                <div
                  key={ymd}
                  title={mood ? `${day}: ${mood}` : `${day}`}
                  className={`flex aspect-square items-center justify-center rounded-lg text-xs font-semibold text-[#1A2E22] ${isToday ? "ring-2 ring-[#7BAE8A]" : ""}`}
                  style={{ backgroundColor: mood ? `${bg}55` : bg }}
                >
                  {day}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
