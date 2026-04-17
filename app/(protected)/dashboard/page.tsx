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

type CareProfileRow = {
  id: string;
  full_name: string;
  date_of_birth: string | null;
  blood_type: string | null;
  medical_conditions: string[] | null;
  allergies: string[] | null;
  created_at: string;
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

  const { data: profiles, error: profilesError } = await supabase
    .from("care_profiles")
    .select("id, full_name, date_of_birth, blood_type, medical_conditions, allergies, created_at")
    .order("created_at", { ascending: false });

  const list = (profiles ?? []) as CareProfileRow[];
  const hasProfiles = list.length > 0;
  const profileIds = list.map((p) => p.id);
  const defaultProfileId = profileIds[0] ?? "";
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

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
            <h2 className="font-display mt-1 text-2xl font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-3xl">
              Your care hub
            </h2>
            <p className="mt-1 text-[17px] leading-[1.75] text-[#5C6D5F]">
              Everything your family needs in one calm place.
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

        {!profilesError && !hasProfiles && (
          <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-14 text-center shadow-sm transition-all duration-200 hover:-translate-y-px">
            <div className="mx-auto mb-4 h-1 w-14 rounded-full bg-[#F2A97E]" aria-hidden />
            <h3 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              Welcome to KinCare
            </h3>
            <p className="mx-auto mt-3 max-w-md text-[17px] leading-[1.75] text-[#5C6D5F]">
              You have not created a care profile yet. Add one to keep health details organized for
              someone you look after.
            </p>
            <Link
              href="/profile/new"
              className="mt-8 inline-flex items-center justify-center rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#6a9e7a]"
            >
              Create your first profile
            </Link>
          </div>
        )}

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

            <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-px">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#F2A97E]">Medications</p>
                <p className="font-display mt-2 text-3xl font-medium text-[#1A2E22]">{totalActiveMedications}</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">Active across profiles</p>
              </div>
              <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-px">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#7BAE8A]">Upcoming</p>
                <p className="font-display mt-2 text-3xl font-medium text-[#1A2E22]">{appointmentsNext30Days}</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">Appointments (30 days)</p>
              </div>
              <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-px">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#A89CC8]">Care Circle</p>
                <p className="font-display mt-2 text-3xl font-medium text-[#1A2E22]">{totalCircleMembers}</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">Members linked</p>
              </div>
              <div
                className={`rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-px ${
                  totalOverdueBills > 0 ? "ring-1 ring-[#c45c4a]/25" : totalDueSoonBills > 0 ? "ring-1 ring-[#E8B86D]/35" : ""
                }`}
              >
                <p
                  className={`text-xs font-semibold uppercase tracking-wide ${
                    totalOverdueBills > 0 ? "text-[#c45c4a]" : totalDueSoonBills > 0 ? "text-[#b8892c]" : "text-[#5C6D5F]"
                  }`}
                >
                  {billsStatLabel}
                </p>
                <p className="font-display mt-2 text-3xl font-medium text-[#1A2E22]">{billsStatCount}</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">
                  {totalOverdueBills > 0
                    ? `${totalOverdueBills} overdue`
                    : totalDueSoonBills > 0
                      ? `${totalDueSoonBills} due soon`
                      : "None due soon"}
                </p>
              </div>
            </div>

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
                          <div className="flex flex-wrap items-start gap-4">
                            <Link
                              href={`/profile/${encodeURIComponent(profile.id)}`}
                              className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#EBF4EE] text-base font-semibold text-[#4A7A5C] transition-all duration-200 hover:-translate-y-px hover:bg-[#dff0e5]"
                            >
                              {initialsFromName(profile.full_name)}
                            </Link>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-baseline gap-2 gap-y-1">
                                <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">
                                  <Link
                                    href={`/profile/${encodeURIComponent(profile.id)}`}
                                    className="transition-colors duration-200 hover:text-[#4A7A5C]"
                                  >
                                    {profile.full_name}
                                  </Link>
                                </h3>
                                {age != null && (
                                  <span className="text-sm text-[#5C6D5F]">{age} yrs</span>
                                )}
                                {profile.blood_type ? (
                                  <span className="rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#b85a2c]">
                                    {profile.blood_type}
                                  </span>
                                ) : null}
                              </div>
                              <p className="mt-1 text-sm text-[#5C6D5F]">Born {formatDate(profile.date_of_birth)}</p>
                            </div>
                          </div>

                          {conditions.length > 0 && (
                            <div className="mt-4 flex flex-wrap gap-2">
                              {conditions.map((c) => (
                                <span
                                  key={c}
                                  className="rounded-full border border-[#7BAE8A]/25 bg-[#EBF4EE]/80 px-3 py-1 text-xs font-medium text-[#2d5c3d]"
                                >
                                  {c}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                            <Link
                              href={`/medications?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#F2A97E]/50 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#F2A97E]">
                                Medications
                              </p>
                              <p className="font-display mt-1 text-lg font-medium text-[#1A2E22]">{activeMedCount}</p>
                              {refillAlerts > 0 ? (
                                <span className="mt-1 inline-block rounded-full bg-[#F2A97E] px-2 py-0.5 text-[10px] font-bold text-[#1A2E22]">
                                  {refillAlerts} refill{refillAlerts === 1 ? "" : "s"}
                                </span>
                              ) : (
                                <p className="mt-1 text-xs text-[#8A9A8D]">Active</p>
                              )}
                            </Link>
                            <Link
                              href={`/appointments?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#7BAE8A]/45 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7BAE8A]">
                                Appointments
                              </p>
                              <p className="mt-1 line-clamp-2 text-sm font-medium leading-snug text-[#1A2E22]">
                                {nextAppointment && nextAppointmentLabel
                                  ? `${formatDate(nextAppointment.appointment_date.split("T")[0] ?? null)} · ${nextAppointment.title}`
                                  : "None scheduled"}
                              </p>
                            </Link>
                            <Link
                              href={`/documents?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#7BAE8A]/40 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#4A7A5C]">
                                Documents
                              </p>
                              <p className="font-display mt-1 text-lg font-medium text-[#1A2E22]">{documentCount}</p>
                              <p className="mt-1 text-xs text-[#8A9A8D]">Files</p>
                            </Link>
                            <Link
                              href={`/bills?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#c45c4a]/30 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#c45c4a]">Bills</p>
                              <p className="font-display mt-1 text-lg font-medium text-[#1A2E22]">
                                {overdueBillCount + (dueSoonBillsByProfile[profile.id] ?? 0)}
                              </p>
                              {overdueBillCount > 0 ? (
                                <span className="mt-1 inline-block rounded-full bg-[#c45c4a] px-2 py-0.5 text-[10px] font-bold text-white">
                                  {overdueBillCount} overdue
                                </span>
                              ) : (
                                <p className="mt-1 text-xs text-[#8A9A8D]">Tracked</p>
                              )}
                            </Link>
                            <Link
                              href={`/notes?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#F2A97E]/45 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#F2A97E]">Notes</p>
                              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#1A2E22]">
                                {latestNote?.content?.trim()
                                  ? `${latestNote.author_name?.trim() || "Someone"} · ${lastNoteRelative ?? ""}`
                                  : "No notes yet"}
                              </p>
                            </Link>
                            <Link
                              href={`/circle?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#A89CC8]/40 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#A89CC8]">
                                Care Circle
                              </p>
                              <p className="font-display mt-1 text-lg font-medium text-[#1A2E22]">{circleMemberCount}</p>
                              <p className="mt-1 text-xs text-[#8A9A8D]">Members</p>
                            </Link>
                            <Link
                              href={`/report?profileId=${encodeURIComponent(profile.id)}`}
                              className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3 transition-all duration-200 hover:border-[#7BAE8A]/45 hover:shadow-sm"
                            >
                              <p className="text-[11px] font-semibold uppercase tracking-wide text-[#7BAE8A]">Report</p>
                              <p className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-[#45785A]">
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" strokeLinejoin="round" />
                                  <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" strokeLinecap="round" />
                                </svg>
                                Generate
                              </p>
                              <p className="mt-1 text-xs text-[#8A9A8D]">Health PDF</p>
                            </Link>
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

                          <div className="mt-5 flex flex-wrap gap-2">
                            <Link
                              href={`/medications?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#F2A97E] bg-white px-3 py-1.5 text-xs font-semibold text-[#b85a2c] transition-all duration-200 hover:bg-[#FDF0E8] sm:text-sm"
                            >
                              Medications
                            </Link>
                            <Link
                              href={`/appointments?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE] sm:text-sm"
                            >
                              Appointments
                            </Link>
                            <Link
                              href={`/notes?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#F2A97E] bg-white px-3 py-1.5 text-xs font-semibold text-[#b85a2c] transition-all duration-200 hover:bg-[#FDF0E8] sm:text-sm"
                            >
                              Notes
                            </Link>
                            <Link
                              href={`/vitals?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE] sm:text-sm"
                            >
                              Vitals
                            </Link>
                            <Link
                              href={`/checkin?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#E8B86D] bg-white px-3 py-1.5 text-xs font-semibold text-[#8b4a24] transition-all duration-200 hover:bg-[#FDF0E8] sm:text-sm"
                            >
                              Check-in
                            </Link>
                            <Link
                              href={`/ask?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#A89CC8] bg-[#A89CC8] px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-[#9a8db8] sm:text-sm"
                            >
                              Ask AI
                            </Link>
                            <Link
                              href={`/qr-card?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#7BAE8A] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE] sm:text-sm"
                            >
                              QR Card
                            </Link>
                            <Link
                              href={`/documents?profileId=${encodeURIComponent(profile.id)}`}
                              className="inline-flex items-center justify-center rounded-full border-2 border-[#4A7A5C] bg-[#1A2E22] px-3 py-1.5 text-xs font-semibold text-white transition-all duration-200 hover:bg-[#2d4a38] sm:text-sm"
                            >
                              View Details
                            </Link>
                          </div>
                        </article>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <aside className="lg:col-span-1">
                <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-6">
                  <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#1A2E22]">
                    Recent activity
                  </h3>
                  <p className="mt-1 text-sm text-[#5C6D5F]">Latest notes across your profiles</p>
                  {recentNotes.length === 0 ? (
                    <p className="mt-6 text-sm text-[#8A9A8D]">No notes yet. Add one from a profile&apos;s notes page.</p>
                  ) : (
                    <ul className="relative mt-6 space-y-0">
                      {recentNotes.map((n, idx) => {
                        const preview = (n.content ?? "").trim().slice(0, 72);
                        const suffix = (n.content ?? "").trim().length > 72 ? "…" : "";
                        const elder = nameByProfile[n.profile_id] ?? "Profile";
                        const author = n.author_name?.trim() || "Someone";
                        return (
                          <li key={n.id} className="relative flex gap-3 pb-6 last:pb-0">
                            {idx < recentNotes.length - 1 ? (
                              <div
                                className="absolute left-[7px] top-3 h-[calc(100%-0.5rem)] w-px bg-[#E8E0D8]"
                                aria-hidden
                              />
                            ) : null}
                            <div className="relative z-[1] flex shrink-0 flex-col items-center pt-1">
                              <span
                                className={`h-3.5 w-3.5 rounded-full ${timelineDotClass(n.profile_id)} ring-4 ring-white`}
                                aria-hidden
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="text-sm leading-snug text-[#1A2E22]">
                                <span className="font-medium">{author}</span> on{" "}
                                <span className="text-[#4A7A5C]">{elder}</span>
                              </p>
                              <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                                {preview}
                                {suffix}
                              </p>
                              <p className="mt-1 text-xs text-[#8A9A8D]">
                                {formatRelativeTime(n.created_at, now)}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {globalNextAppointment && (
                    <div className="mt-6 rounded-xl border border-[#7BAE8A]/35 bg-[#EBF4EE] p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#4A7A5C]">Next appointment</p>
                      <p className="mt-1 font-display text-base font-medium text-[#1A2E22]">
                        {globalNextAppointment.title}
                      </p>
                      <p className="mt-0.5 text-sm text-[#5C6D5F]">
                        {nameByProfile[globalNextAppointment.profile_id] ?? "Profile"} ·{" "}
                        {formatDateTime(globalNextAppointment.appointment_date)}
                      </p>
                      <Link
                        href={`/appointments?profileId=${encodeURIComponent(globalNextAppointment.profile_id)}`}
                        className="mt-3 inline-flex text-sm font-semibold text-[#4A7A5C] underline-offset-2 hover:underline"
                      >
                        View in calendar
                      </Link>
                    </div>
                  )}
                </div>
              </aside>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
