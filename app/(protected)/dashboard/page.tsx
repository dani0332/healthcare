import Link from "next/link";
import { redirect } from "next/navigation";
import { CheckinReminder } from "@/components/dashboard/checkin-reminder";
import { TodaysMedicationsSummary } from "@/components/dashboard/todays-medications-summary";
import { feelingEmoji } from "@/lib/checkin/mood-color";
import { createClient } from "@/lib/supabase/server";
import { getBillBucket } from "@/lib/bill-buckets";
import {
  BP_COLORS,
  BS_COLORS,
  bloodSugarMgDl,
  classifyBloodPressure,
  classifyBloodSugarMgDl,
} from "@/lib/health/vitals-classify";
import { formatLocalYmd, parseLocalDate, startOfDay } from "@/lib/parse-local-date";
import { formatRelativeTime } from "@/lib/relative-time";
import { EmptyDashboard } from "@/components/empty-states/EmptyDashboard";
import { getProfilePhotoUrl } from "@/app/actions/profile-photo";
import { getLabels } from "@/lib/mode-labels";
import { GettingStartedChecklist } from "@/components/dashboard/getting-started-checklist";

type CareProfileRow = {
  id: string;
  full_name: string;
  is_self: boolean | null;
  date_of_birth: string | null;
  blood_type: string | null;
  medical_conditions: string[] | null;
  allergies: string[] | null;
  created_at: string;
  photo_url?: string | null;
};

type MedicationRow = {
  id: string;
  profile_id: string;
  name: string;
  dosage: string | null;
  is_active: boolean | null;
  refill_date: string | null;
};

type CircleMemberCountRow = {
  profile_id: string;
};

type AppointmentRow = {
  id: string;
  profile_id: string;
  title: string;
  appointment_date: string;
};

type TodayAppointmentRow = {
  id: string;
  profile_id: string;
  title: string;
  appointment_date: string;
  doctor_name: string | null;
};

type DocumentCountRow = {
  profile_id: string;
};

type LatestNoteRow = {
  profile_id: string;
  content: string;
  created_at: string;
  author_name: string | null;
};

type BillDashRow = {
  profile_id: string;
  status: string | null;
  due_date: string;
};

type NoteFeedRow = {
  id: string;
  profile_id: string;
  content: string;
  created_at: string;
  author_name: string | null;
};

function formatDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value + "T12:00:00");
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(value: string | null) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function calcAge(dob: string | null, ref: Date): number | null {
  if (!dob) return null;
  const birth = new Date(dob + "T12:00:00");
  if (Number.isNaN(birth.getTime())) return null;
  let age = ref.getFullYear() - birth.getFullYear();
  const m = ref.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < birth.getDate())) age -= 1;
  return age;
}

function initialsFromName(fullName: string) {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]!}${parts[parts.length - 1]![0]!}`.toUpperCase();
  if (parts[0]?.length) return parts[0]!.slice(0, 2).toUpperCase();
  return "?";
}

function refillDueThisWeek(refillDate: string | null, now: Date) {
  if (!refillDate?.trim()) return false;
  const d = parseLocalDate(refillDate.trim());
  if (Number.isNaN(d.getTime())) return false;
  const start = startOfDay(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return d >= start && d < end;
}

function daysUntilAppointment(iso: string, now: Date) {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  const start = startOfDay(now).getTime();
  const diff = t - start;
  return Math.ceil(diff / 86400000);
}

function timelineDotClass(profileId: string) {
  const h = profileId.split("").reduce((acc, c) => acc + c.charCodeAt(0), 0) % 3;
  if (h === 0) return "bg-[#7BAE8A]";
  if (h === 1) return "bg-[#F2A97E]";
  return "bg-[#A89CC8]";
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const onboardingCompleted =
    (user.user_metadata as Record<string, unknown> | undefined)?.onboarding_completed;
  if (onboardingCompleted === false) {
    redirect("/onboarding");
  }

  const { data: userPref } = await supabase
    .from("user_preferences")
    .select("onboarding_checklist_dismissed")
    .eq("user_id", user.id)
    .single();
  const checklistDismissed = Boolean(userPref?.onboarding_checklist_dismissed);

  const { data: profiles, error: profilesError } = await supabase
    .from("care_profiles")
    .select("id, full_name, is_self, date_of_birth, blood_type, medical_conditions, allergies, created_at, photo_url")
    .order("created_at", { ascending: false });

  const list = (profiles ?? []) as CareProfileRow[];
  const hasProfiles = list.length > 0;
  const profileIds = list.map((p) => p.id);
  const defaultProfileId = profileIds[0] ?? "";
  const firstProfile = list[0] ?? null;
  const firstName = firstProfile?.full_name?.trim().split(/\s+/)[0] || "Profile";
  const labels = getLabels({
    firstName,
    isSelf: Boolean(firstProfile?.is_self),
  });
  const nameByProfile = Object.fromEntries(list.map((p) => [p.id, p.full_name]));

  const medsByProfile: Record<string, MedicationRow[]> = {};
  let totalActiveMedications = 0;
  if (hasProfiles && !profilesError) {
    const { data: medRows } = await supabase
      .from("medications")
      .select("id, profile_id, name, dosage, is_active, refill_date")
      .in("profile_id", profileIds);

    for (const row of (medRows ?? []) as MedicationRow[]) {
      if (!medsByProfile[row.profile_id]) medsByProfile[row.profile_id] = [];
      medsByProfile[row.profile_id].push(row);
      if (row.is_active === true) totalActiveMedications += 1;
    }
  }

  const circleCountByProfile: Record<string, number> = {};
  let totalCircleMembers = 0;
  if (hasProfiles && !profilesError) {
    const { data: circleRows } = await supabase
      .from("care_circle_members")
      .select("profile_id")
      .in("profile_id", profileIds);

    for (const row of (circleRows ?? []) as CircleMemberCountRow[]) {
      circleCountByProfile[row.profile_id] = (circleCountByProfile[row.profile_id] ?? 0) + 1;
      totalCircleMembers += 1;
    }
  }

  const nextAppointmentByProfile: Record<string, AppointmentRow> = {};
  const allFutureAppointments: AppointmentRow[] = [];
  if (hasProfiles && !profilesError) {
    const nowIso = new Date().toISOString();
    const { data: appointmentRows } = await supabase
      .from("appointments")
      .select("id, profile_id, title, appointment_date")
      .in("profile_id", profileIds)
      .gte("appointment_date", nowIso)
      .order("appointment_date", { ascending: true });

    for (const row of (appointmentRows ?? []) as AppointmentRow[]) {
      allFutureAppointments.push(row);
      if (!nextAppointmentByProfile[row.profile_id]) {
        nextAppointmentByProfile[row.profile_id] = row;
      }
    }
  }

  const now = new Date();
  const in30 = new Date(now);
  in30.setDate(in30.getDate() + 30);
  let appointmentsNext30Days = 0;
  for (const a of allFutureAppointments) {
    const t = new Date(a.appointment_date).getTime();
    if (!Number.isNaN(t) && t <= in30.getTime()) appointmentsNext30Days += 1;
  }

  const docCountByProfile: Record<string, number> = {};
  if (hasProfiles && !profilesError) {
    const { data: docRows } = await supabase
      .from("documents")
      .select("profile_id")
      .in("profile_id", profileIds);

    for (const row of (docRows ?? []) as DocumentCountRow[]) {
      docCountByProfile[row.profile_id] = (docCountByProfile[row.profile_id] ?? 0) + 1;
    }
  }

  const latestNoteByProfile: Record<string, LatestNoteRow> = {};
  if (hasProfiles && !profilesError) {
    const { data: noteRows } = await supabase
      .from("notes")
      .select("profile_id, content, created_at, author_name")
      .in("profile_id", profileIds)
      .order("created_at", { ascending: false });

    for (const row of (noteRows ?? []) as LatestNoteRow[]) {
      if (!latestNoteByProfile[row.profile_id]) {
        latestNoteByProfile[row.profile_id] = row;
      }
    }
  }

  const overdueBillsByProfile: Record<string, number> = {};
  const dueSoonBillsByProfile: Record<string, number> = {};
  let totalOverdueBills = 0;
  let totalDueSoonBills = 0;
  if (hasProfiles && !profilesError) {
    const { data: billRows } = await supabase
      .from("bills")
      .select("profile_id, status, due_date")
      .in("profile_id", profileIds);

    for (const row of (billRows ?? []) as BillDashRow[]) {
      const bucket = getBillBucket(row, now);
      if (bucket === "overdue") {
        overdueBillsByProfile[row.profile_id] = (overdueBillsByProfile[row.profile_id] ?? 0) + 1;
        totalOverdueBills += 1;
      } else if (bucket === "dueSoon") {
        dueSoonBillsByProfile[row.profile_id] = (dueSoonBillsByProfile[row.profile_id] ?? 0) + 1;
        totalDueSoonBills += 1;
      }
    }
  }

  let recentNotes: NoteFeedRow[] = [];
  if (hasProfiles && !profilesError) {
    const { data: feedRows } = await supabase
      .from("notes")
      .select("id, profile_id, content, created_at, author_name")
      .in("profile_id", profileIds)
      .order("created_at", { ascending: false })
      .limit(10);
    recentNotes = (feedRows ?? []) as NoteFeedRow[];
  }

  const todayYmd = formatLocalYmd(now);
  const doseTodayByProfile: Record<string, { medication_id: string; taken: boolean | null }[]> = {};
  const latestBpByProfile: Record<string, { systolic: number; diastolic: number } | null> = {};
  const latestBsByProfile: Record<
    string,
    { blood_sugar_value: number; blood_sugar_unit: string | null; blood_sugar_context: string | null } | null
  > = {};
  const checkinTodayByProfile: Record<string, { feeling_score: number; mood: string } | null> = {};

  if (hasProfiles && !profilesError) {
    const { data: doseTodayRows } = await supabase
      .from("medication_doses")
      .select("profile_id, medication_id, taken")
      .in("profile_id", profileIds)
      .eq("scheduled_date", todayYmd);

    for (const r of doseTodayRows ?? []) {
      const pid = (r as { profile_id: string }).profile_id;
      if (!doseTodayByProfile[pid]) doseTodayByProfile[pid] = [];
      doseTodayByProfile[pid].push({
        medication_id: (r as { medication_id: string }).medication_id,
        taken: (r as { taken: boolean | null }).taken,
      });
    }

    const { data: vitalDash } = await supabase
      .from("health_vitals")
      .select("profile_id, vital_type, systolic, diastolic, blood_sugar_value, blood_sugar_unit, blood_sugar_context")
      .in("profile_id", profileIds)
      .order("measured_at", { ascending: false });

    for (const v of vitalDash ?? []) {
      const pid = (v as { profile_id: string }).profile_id;
      const vt = (v as { vital_type: string }).vital_type;
      if (vt === "blood_pressure" && latestBpByProfile[pid] == null) {
        const systolic = (v as { systolic: number | null }).systolic;
        const diastolic = (v as { diastolic: number | null }).diastolic;
        if (systolic != null && diastolic != null) {
          latestBpByProfile[pid] = { systolic, diastolic };
        }
      }
      if (vt === "blood_sugar" && latestBsByProfile[pid] == null) {
        const val = (v as { blood_sugar_value: number | null }).blood_sugar_value;
        if (val != null) {
          latestBsByProfile[pid] = {
            blood_sugar_value: val,
            blood_sugar_unit: (v as { blood_sugar_unit: string | null }).blood_sugar_unit,
            blood_sugar_context: (v as { blood_sugar_context: string | null }).blood_sugar_context,
          };
        }
      }
    }

    const { data: checkinsToday } = await supabase
      .from("daily_checkins")
      .select("profile_id, feeling_score, mood")
      .in("profile_id", profileIds)
      .eq("checkin_date", todayYmd);

    for (const c of checkinsToday ?? []) {
      checkinTodayByProfile[(c as { profile_id: string }).profile_id] = {
        feeling_score: (c as { feeling_score: number }).feeling_score,
        mood: (c as { mood: string }).mood,
      };
    }
  }

  const checkinReminderItems = list
    .filter((p) => !checkinTodayByProfile[p.id])
    .map((p) => ({ profileId: p.id, elderName: p.full_name }));

  const globalNextAppointment = allFutureAppointments[0] ?? null;
  const globalNextDays = globalNextAppointment
    ? daysUntilAppointment(globalNextAppointment.appointment_date, now)
    : null;

  let refillDueWeekTotal = 0;
  for (const p of list) {
    const meds = medsByProfile[p.id] ?? [];
    for (const m of meds) {
      if (m.is_active === true && refillDueThisWeek(m.refill_date, now)) refillDueWeekTotal += 1;
    }
  }

  const showRefillAlert = refillDueWeekTotal > 0;
  const showOverdueAlert = totalOverdueBills > 0;
  const showApptAlert =
    globalNextAppointment != null &&
    globalNextDays != null &&
    globalNextDays >= 0 &&
    globalNextDays <= 14;

  const billsStatCount = totalOverdueBills + totalDueSoonBills;
  const billsStatLabel =
    totalOverdueBills > 0 ? "Overdue / due soon" : totalDueSoonBills > 0 ? "Due soon" : "Bills";

  const photoUrlByProfile: Record<string, string | null> = {};
  await Promise.all(
    list.map(async (profile) => {
      photoUrlByProfile[profile.id] = await getProfilePhotoUrl(profile.photo_url ?? null);
    }),
  );

  let hasQrVisibilityForActiveProfile = false;
  if (defaultProfileId) {
    const { data: qrRow } = await supabase
      .from("qr_visibility")
      .select("profile_id")
      .eq("profile_id", defaultProfileId)
      .maybeSingle();
    hasQrVisibilityForActiveProfile = Boolean(qrRow?.profile_id);
  }

  const activeProfileMedicationCount = defaultProfileId
    ? (medsByProfile[defaultProfileId] ?? []).length
    : 0;
  const activeProfileCircleCount = defaultProfileId ? (circleCountByProfile[defaultProfileId] ?? 0) : 0;
  const checklistItems = [
    {
      key: "profile" as const,
      label: "Add a care profile",
      complete: list.length > 0,
      actionLabel: "Add profile",
      href: "/onboarding/profile",
    },
    {
      key: "medication" as const,
      label: "Add a medication",
      complete: activeProfileMedicationCount > 0,
      actionLabel: "Add medication",
      href: "/medications",
    },
    {
      key: "card" as const,
      label: "Set up your emergency card",
      complete: hasQrVisibilityForActiveProfile,
      actionLabel: "Set up card",
      href: defaultProfileId ? `/profile/${encodeURIComponent(defaultProfileId)}` : "/onboarding/profile",
    },
    {
      key: "invite" as const,
      label: "Invite a circle member",
      complete: activeProfileCircleCount > 1,
      actionLabel: "Invite member",
      href: "/circle",
    },
  ];

  // Today briefing section (only for active/default profile)
  const todayStart = startOfDay(now);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  const dayLabel = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const greetingPrefix =
    now.getHours() < 12 ? "Good morning" : now.getHours() < 17 ? "Good afternoon" : "Good evening";
  const todayGreeting = firstProfile?.is_self
    ? `${greetingPrefix}.`
    : `${greetingPrefix}, ${firstName}.`;

  let dueMedicationCount = 0;
  let dueMedicationNames: string[] = [];
  let todayAppointments: TodayAppointmentRow[] = [];
  let unreadFeedCount = 0;
  let hasRecentVitals = false;

  if (defaultProfileId) {
    const { data: dueDoses } = await supabase
      .from("medication_doses")
      .select("medication_id, taken")
      .eq("profile_id", defaultProfileId)
      .eq("scheduled_date", todayYmd)
      .neq("taken", true);

    const dueRows = (dueDoses ?? []) as { medication_id: string; taken: boolean | null }[];
    dueMedicationCount = dueRows.length;
    if (dueRows.length > 0) {
      const medsForProfile = medsByProfile[defaultProfileId] ?? [];
      const medNameById = new Map(medsForProfile.map((m) => [m.id, m.name]));
      dueMedicationNames = Array.from(
        new Set(
          dueRows
            .map((d) => medNameById.get(d.medication_id))
            .filter((name): name is string => Boolean(name)),
        ),
      ).slice(0, 3);
    }

    const { data: apptRows } = await supabase
      .from("appointments")
      .select("id, profile_id, title, appointment_date, doctor_name")
      .eq("profile_id", defaultProfileId)
      .gte("appointment_date", todayStart.toISOString())
      .lt("appointment_date", tomorrowStart.toISOString())
      .order("appointment_date", { ascending: true })
      .limit(2);
    todayAppointments = (apptRows ?? []) as TodayAppointmentRow[];

    const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { count: unreadCount } = await supabase
      .from("notes")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", defaultProfileId)
      .eq("is_deleted", false)
      .neq("author_id", user.id)
      .gte("created_at", sevenDaysAgoIso);
    unreadFeedCount = unreadCount ?? 0;

    const threeDaysAgoIso = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const { count: recentVitalsCount } = await supabase
      .from("health_vitals")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", defaultProfileId)
      .gte("measured_at", threeDaysAgoIso);
    hasRecentVitals = (recentVitalsCount ?? 0) > 0;
  }

  const todayBriefingRows = [
    dueMedicationCount > 0
      ? {
          key: "meds",
          icon: "💊",
          title: `${dueMedicationCount} medication${dueMedicationCount === 1 ? "" : "s"} due today`,
          linkHref: "/medications",
          linkLabel: "View medications →",
          pills: dueMedicationNames,
          details: null as string[] | null,
        }
      : null,
    todayAppointments.length > 0
      ? {
          key: "appts",
          icon: "📅",
          title: `${todayAppointments.length} appointment${todayAppointments.length === 1 ? "" : "s"} today`,
          linkHref: "/appointments",
          linkLabel: "View calendar →",
          pills: [] as string[],
          details: todayAppointments.map((appt) => {
            const d = new Date(appt.appointment_date);
            const time = Number.isNaN(d.getTime())
              ? "Time TBD"
              : d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
            const provider = appt.doctor_name?.trim() ? ` · ${appt.doctor_name.trim()}` : "";
            return `${appt.title} — ${time}${provider}`;
          }),
        }
      : null,
    unreadFeedCount > 0
      ? {
          key: "feed",
          icon: "💬",
          title: `${unreadFeedCount} new update${unreadFeedCount === 1 ? "" : "s"} in your Care Feed`,
          linkHref: "/care-feed",
          linkLabel: "View Care Feed →",
          pills: [] as string[],
          details: null as string[] | null,
        }
      : null,
    !hasRecentVitals && defaultProfileId
      ? {
          key: "vitals",
          icon: "📊",
          title: "No vitals logged in the last 3 days",
          linkHref: "/vitals",
          linkLabel: "Log a reading →",
          pills: [] as string[],
          details: null as string[] | null,
        }
      : null,
  ].filter((row): row is NonNullable<typeof row> => Boolean(row));

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
              {now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
            </p>
            <h2 className="font-display mt-1 text-2xl font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-3xl">
              {(() => {
                const hour = now.getHours();
                const greeting = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
                return greeting;
              })()}
            </h2>
            <p className="mt-1 text-[17px] leading-[1.75] text-[#5C6D5F]">
              {labels.dashboardGreeting}
            </p>
          </div>
          {hasProfiles && (
            <Link
              href="/profile/new"
              className="inline-flex w-fit items-center justify-center rounded-2xl bg-[#F2A97E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:opacity-95"
            >
              Add profile
            </Link>
          )}
        </div>

        {profilesError && (
          <p className="mb-6 rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
            We could not load care profiles right now. Refresh the page or try again shortly.
          </p>
        )}

        {todayBriefingRows.length > 0 ? (
          <section className="mb-4 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h3 className="font-display text-lg font-semibold text-[#1A2E22]">{todayGreeting}</h3>
              <p className="text-sm text-[#5C6D5F]">{dayLabel}</p>
            </div>
            <div className="mt-3">
              {todayBriefingRows.map((row) => (
                <div
                  key={row.key}
                  className="flex items-start gap-3 border-b border-[#E8E0D8] py-2 last:border-0"
                >
                  <span
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F3EEE8] text-base"
                    aria-hidden
                  >
                    {row.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm text-[#1A2E22]">{row.title}</p>
                    {row.pills.length > 0 ? (
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {row.pills.map((pill) => (
                          <span
                            key={pill}
                            className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs text-[#4A7A5C]"
                          >
                            {pill}
                          </span>
                        ))}
                      </div>
                    ) : null}
                    {row.details ? (
                      <ul className="mt-1 space-y-0.5">
                        {row.details.map((line) => (
                          <li key={line} className="text-sm text-[#5C6D5F]">
                            {line}
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    <Link href={row.linkHref} className="mt-0.5 block text-xs text-[#4A7A5C] hover:underline">
                      {row.linkLabel}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {!checklistDismissed && (
          <GettingStartedChecklist
            items={checklistItems}
            dismissed={checklistDismissed}
          />
        )}

        {!profilesError && !hasProfiles && <EmptyDashboard />}

        {hasProfiles && !profilesError && (
          <>
            {(showRefillAlert || showOverdueAlert || showApptAlert) && (
              <div className="mb-6 -mx-1 overflow-x-auto pb-1">
                <div className="flex min-w-min gap-3 px-1">
                  {showRefillAlert && (
                    <Link
                      href={
                        defaultProfileId
                          ? `/medications?profileId=${encodeURIComponent(defaultProfileId)}`
                          : "/medications"
                      }
                      className="shrink-0 rounded-full border border-[#F2A97E]/40 bg-[#FDF0E8] px-4 py-2 text-sm font-semibold text-[#8b4a24] shadow-sm transition-all duration-200 hover:-translate-y-px"
                    >
                      {refillDueWeekTotal} medication refill{refillDueWeekTotal === 1 ? "" : "s"} due
                      this week
                    </Link>
                  )}
                  {showOverdueAlert && (
                    <Link
                      href={
                        defaultProfileId
                          ? `/bills?profileId=${encodeURIComponent(defaultProfileId)}`
                          : "/bills"
                      }
                      className="shrink-0 rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-2 text-sm font-semibold text-[#9b4336] shadow-sm transition-all duration-200 hover:-translate-y-px"
                    >
                      {totalOverdueBills} overdue bill{totalOverdueBills === 1 ? "" : "s"}
                    </Link>
                  )}
                  {showApptAlert && globalNextAppointment && globalNextDays != null && (
                    <Link
                      href={`/appointments?profileId=${encodeURIComponent(globalNextAppointment.profile_id)}`}
                      className="shrink-0 rounded-full border border-[#7BAE8A]/40 bg-[#EBF4EE] px-4 py-2 text-sm font-semibold text-[#2d5c3d] shadow-sm transition-all duration-200 hover:-translate-y-px"
                    >
                      Appointment in {globalNextDays === 0 ? "today" : `${globalNextDays} day${globalNextDays === 1 ? "" : "s"}`}
                      : {globalNextAppointment.title}
                    </Link>
                  )}
                </div>
              </div>
            )}


            <div className="grid gap-8 lg:grid-cols-3">
              <div className="space-y-6 lg:col-span-2">
                {checkinReminderItems.length > 0 ? (
                  <CheckinReminder items={checkinReminderItems} todayYmd={todayYmd} />
                ) : null}
                <ul className="space-y-6">
                  {list.map((profile) => {
                    const profileMeds = medsByProfile[profile.id] ?? [];
                    const activeMeds = profileMeds.filter((m) => m.is_active === true);
                    const activeMedCount = activeMeds.length;
                    const refillAlerts = activeMeds.filter((m) => refillDueThisWeek(m.refill_date, now)).length;
                    const circleMemberCount = circleCountByProfile[profile.id] ?? 0;
                    const documentCount = docCountByProfile[profile.id] ?? 0;
                    const overdueBillCount = overdueBillsByProfile[profile.id] ?? 0;
                    const latestNote = latestNoteByProfile[profile.id];
                    const lastNoteRelative = latestNote
                      ? formatRelativeTime(latestNote.created_at, now)
                      : null;
                    const nextAppointment = nextAppointmentByProfile[profile.id];
                    const nextAppointmentLabel = formatDateTime(nextAppointment?.appointment_date ?? null);
                    const age = calcAge(profile.date_of_birth, now);
                    const conditions = profile.medical_conditions ?? [];
                    const doseRowsToday = doseTodayByProfile[profile.id] ?? [];
                    const medIds = activeMeds.map((m) => m.id);
                    let takenCount = 0;
                    for (const id of medIds) {
                      const d = doseRowsToday.find((x) => x.medication_id === id);
                      if (d?.taken === true) takenCount += 1;
                    }
                    const bp = latestBpByProfile[profile.id];
                    const bs = latestBsByProfile[profile.id];
                    const bpDec = bp ? classifyBloodPressure(bp.systolic, bp.diastolic) : null;
                    const bsDec = bs
                      ? classifyBloodSugarMgDl(
                          bloodSugarMgDl(bs.blood_sugar_value, bs.blood_sugar_unit === "mmol/L" ? "mmol/L" : "mg/dL"),
                          bs.blood_sugar_context ?? "Random",
                        )
                      : null;
                    const checkin = checkinTodayByProfile[profile.id];

                    return (
                      <li key={profile.id}>
                        <article className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-px sm:p-6">
                          <div className="flex items-start gap-4">
                            <Link
                              href={`/profile/${encodeURIComponent(profile.id)}`}
                              className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-px"
                            >
                              {photoUrlByProfile[profile.id] ? (
                                <img
                                  src={photoUrlByProfile[profile.id]!}
                                  alt={`${profile.full_name} profile photo`}
                                  className="h-16 w-16 object-cover rounded-2xl"
                                />
                              ) : (
                                <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1A2E22] text-lg font-semibold text-[#7BAE8A] hover:bg-[#2d4a38]">
                                  {initialsFromName(profile.full_name)}
                                </div>
                              )}
                            </Link>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">
                                  <Link
                                    href={`/profile/${encodeURIComponent(profile.id)}`}
                                    className="transition-colors duration-200 hover:text-[#4A7A5C]"
                                  >
                                    {profile.full_name}
                                  </Link>
                                </h3>
                                <Link
                                  href={`/profile/${encodeURIComponent(profile.id)}`}
                                  className="text-xs font-semibold text-[#7BAE8A] hover:text-[#4A7A5C]"
                                >
                                  View profile →
                                </Link>
                              </div>
                              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                                {age != null && (
                                  <span className="text-sm text-[#5C6D5F]">{age} yrs</span>
                                )}
                                {profile.date_of_birth && (
                                  <span className="text-sm text-[#8A9A8D]">· Born {formatDate(profile.date_of_birth)}</span>
                                )}
                                {profile.blood_type ? (
                                  <span className="rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#b85a2c]">
                                    {profile.blood_type}
                                  </span>
                                ) : null}
                              </div>
                              {conditions.length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                  {conditions.map((c) => (
                                    <span
                                      key={c}
                                      className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-medium text-[#5C6D5F]"
                                    >
                                      {c}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>



                          <div className="mt-5 space-y-4">
                            <TodaysMedicationsSummary
                              profileId={profile.id}
                              elderName={profile.full_name}
                              scheduledDate={todayYmd}
                              takenCount={takenCount}
                              totalCount={activeMedCount}
                            />
                            <div className="grid gap-3 sm:grid-cols-2">
                              <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7BAE8A]">Latest BP</p>
                                {bp && bpDec ? (
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <span className="font-display text-lg text-[#1A2E22]">
                                      {bp.systolic}/{bp.diastolic}
                                    </span>
                                    <span
                                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                                      style={{ backgroundColor: BP_COLORS[bpDec.bucket] }}
                                    >
                                      {bpDec.label}
                                    </span>
                                  </div>
                                ) : (
                                  <p className="mt-2 text-sm text-[#8A9A8D]">No readings yet</p>
                                )}
                              </div>
                              <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
                                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#89B8D4]">Latest glucose</p>
                                {bs && bsDec ? (
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <span className="font-display text-lg text-[#1A2E22]">
                                      {bs.blood_sugar_value} {bs.blood_sugar_unit ?? "mg/dL"}
                                    </span>
                                    <span
                                      className="rounded-full px-2.5 py-0.5 text-[10px] font-bold text-white"
                                      style={{ backgroundColor: BS_COLORS[bsDec.bucket] }}
                                    >
                                      {bsDec.label}
                                    </span>
                                  </div>
                                ) : (
                                  <p className="mt-2 text-sm text-[#8A9A8D]">No readings yet</p>
                                )}
                              </div>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/vitals?profileId=${encodeURIComponent(profile.id)}`}
                                className="inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-xs font-semibold text-white hover:opacity-95 sm:text-sm"
                              >
                                Log vitals
                              </Link>
                              {checkin ? (
                                <span className="inline-flex items-center gap-2 rounded-full border border-[#7BAE8A]/40 bg-[#EBF4EE] px-4 py-2 text-xs font-semibold text-[#2d5c3d] sm:text-sm">
                                  <span className="text-base" aria-hidden>
                                    {feelingEmoji(checkin.feeling_score)}
                                  </span>
                                  Checked in · {checkin.mood}
                                </span>
                              ) : (
                                <Link
                                  href={`/checkin?profileId=${encodeURIComponent(profile.id)}`}
                                  className="inline-flex rounded-full border border-[#E8B86D] bg-[#FDF0E8] px-4 py-2 text-xs font-semibold text-[#8b4a24] sm:text-sm"
                                >
                                  Check in today
                                </Link>
                              )}
                              <Link
                                href={`/symptoms?profileId=${encodeURIComponent(profile.id)}`}
                                className="inline-flex rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-xs font-semibold text-[#5C6D5F] sm:text-sm"
                              >
                                Symptoms
                              </Link>
                            </div>
                          </div>


                        </article>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <aside className="lg:col-span-1">
                <div className="space-y-5">
                  {/* Next appointment */}
                  {globalNextAppointment ? (
                    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Next appointment</p>
                      <p className="mt-3 font-display text-lg text-[#1A2E22]">{globalNextAppointment.title}</p>
                      <p className="mt-1 text-sm text-[#5C6D5F]">
                        {new Date(globalNextAppointment.appointment_date).toLocaleDateString(undefined, {
                          weekday: "short", month: "short", day: "numeric"
                        })}
                        {globalNextDays === 0 ? " · Today" : globalNextDays === 1 ? " · Tomorrow" : ` · In ${globalNextDays} days`}
                      </p>
                      {(() => {
                        const apptProfile = list.find(p => p.id === globalNextAppointment.profile_id);
                        return apptProfile ? (
                          <p className="mt-1 text-sm text-[#8A9A8D]">{apptProfile.full_name}</p>
                        ) : null;
                      })()}
                      <Link
                        href={`/appointments?profileId=${encodeURIComponent(globalNextAppointment.profile_id)}`}
                        className="mt-3 inline-flex text-sm font-semibold text-[#45785A] hover:text-[#1A2E22]"
                      >
                        View in calendar →
                      </Link>
                    </div>
                  ) : (
                    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
                      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Next appointment</p>
                      <p className="mt-3 text-sm text-[#5C6D5F]">No upcoming appointments scheduled.</p>
                      <Link
                        href="/appointments"
                        className="mt-3 inline-flex text-sm font-semibold text-[#45785A] hover:text-[#1A2E22]"
                      >
                        Add appointment →
                      </Link>
                    </div>
                  )}

                  {/* Recent activity */}
                  <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Recent activity</p>
                    {recentNotes.length === 0 ? (
                      <p className="mt-3 text-sm text-[#5C6D5F]">No notes yet.</p>
                    ) : (
                      <ul className="mt-3 space-y-3">
                        {recentNotes.slice(0, 5).map((note) => {
                          const noteProfile = list.find(p => p.id === note.profile_id);
                          return (
                            <li key={note.id} className="text-sm">
                              <p className="font-medium text-[#1A2E22] truncate">{noteProfile?.full_name ?? "Profile"}</p>
                              <p className="mt-0.5 text-[#5C6D5F] line-clamp-2">{note.content}</p>
                              <p className="mt-0.5 text-xs text-[#8A9A8D]">{formatRelativeTime(note.created_at, now)}</p>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                    <Link
                      href="/care-feed"
                      className="mt-3 inline-flex text-sm font-semibold text-[#45785A] hover:text-[#1A2E22]"
                    >
                      View all care feed →
                    </Link>
                  </div>

                  {/* Global stats */}
                  <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">Overview</p>
                    <dl className="mt-3 space-y-1 text-sm">
                      <Link
                        href={list[0]?.id ? `/medications?profileId=${encodeURIComponent(list[0].id)}` : '/medications'}
                        className="flex items-center justify-between rounded-xl px-2 py-2 transition-colors hover:bg-[#F3EEE8] group"
                      >
                        <dt className="text-[#5C6D5F] group-hover:text-[#1A2E22] transition-colors">Active medications</dt>
                        <dd className="font-semibold text-[#1A2E22] flex items-center gap-1">
                          {totalActiveMedications}
                          <span className="text-[#8A9A8D] opacity-0 group-hover:opacity-100 transition-opacity text-xs">→</span>
                        </dd>
                      </Link>
                      <Link
                        href={list[0]?.id ? `/appointments?profileId=${encodeURIComponent(list[0].id)}` : '/appointments'}
                        className="flex items-center justify-between rounded-xl px-2 py-2 transition-colors hover:bg-[#F3EEE8] group"
                      >
                        <dt className="text-[#5C6D5F] group-hover:text-[#1A2E22] transition-colors">Appointments (30 days)</dt>
                        <dd className="font-semibold text-[#1A2E22] flex items-center gap-1">
                          {appointmentsNext30Days}
                          <span className="text-[#8A9A8D] opacity-0 group-hover:opacity-100 transition-opacity text-xs">→</span>
                        </dd>
                      </Link>
                      <Link
                        href={list[0]?.id ? `/circle?profileId=${encodeURIComponent(list[0].id)}` : '/circle'}
                        className="flex items-center justify-between rounded-xl px-2 py-2 transition-colors hover:bg-[#F3EEE8] group"
                      >
                        <dt className="text-[#5C6D5F] group-hover:text-[#1A2E22] transition-colors">Care circle members</dt>
                        <dd className="font-semibold text-[#1A2E22] flex items-center gap-1">
                          {totalCircleMembers}
                          <span className="text-[#8A9A8D] opacity-0 group-hover:opacity-100 transition-opacity text-xs">→</span>
                        </dd>
                      </Link>
                      {totalOverdueBills > 0 ? (
                        <Link
                          href={list[0]?.id ? `/bills?profileId=${encodeURIComponent(list[0].id)}` : '/bills'}
                          className="flex items-center justify-between rounded-xl px-2 py-2 transition-colors hover:bg-[#fdf4f2] group"
                        >
                          <dt className="text-[#9b4336] group-hover:text-[#7a3d32] transition-colors">Overdue bills</dt>
                          <dd className="font-semibold text-[#9b4336] flex items-center gap-1">
                            {totalOverdueBills}
                            <span className="text-[#9b4336] opacity-0 group-hover:opacity-100 transition-opacity text-xs">→</span>
                          </dd>
                        </Link>
                      ) : null}
                    </dl>
                  </div>
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
