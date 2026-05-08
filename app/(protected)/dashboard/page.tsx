import Link from "next/link";
import { redirect } from "next/navigation";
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
import { GettingStartedChecklist } from "@/components/dashboard/getting-started-checklist";
import { DashboardBriefingShell } from "@/components/dashboard/dashboard-briefing-shell";
import { BillAlerts } from "@/components/dashboard/BillAlerts";
import { FirstUseBanner } from "@/components/dashboard/FirstUseBanner";
import { HealthTrendAlerts } from "@/components/dashboard/HealthTrendAlerts";
import { PreventiveCareBanner } from "@/components/dashboard/PreventiveCareBanner";
import { getPreventiveCareAlerts } from "@/app/actions/preventive-care";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { getTodayDoses } from "@/app/actions/dose";

type CareProfileRow = {
  id: string;
  full_name: string;
  is_self: boolean | null;
  date_of_birth: string | null;
  blood_type: string | null;
  zip_code: string | null;
  care_situation: 'independent' | 'family' | 'professional' | 'facility' | null;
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
  location: string | null;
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
  author_id: string;
  parent_id: string | null;
  content: string;
  created_at: string;
  author_name: string | null;
};

type MedicationDueTodayItem = {
  id: string;
  profileId: string;
  name: string;
  frequency: string | null;
  dosage: string | null;
  scheduledTime?: string;
  refillsRemaining?: number | null;
};

type AllProfileItem = {
  id: string;
  fullName: string;
  isSelf: boolean;
  relationship: string | null;
  dateOfBirth: string | null;
  photoUrl: string | null;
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

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function userNameFromUser(user: { email?: string | null; user_metadata?: Record<string, unknown> | null }) {
  const meta = (user.user_metadata as Record<string, unknown> | undefined) ?? undefined;
  const full =
    typeof meta?.full_name === "string"
      ? meta.full_name
      : typeof meta?.name === "string"
        ? meta.name
        : "";
  if (full.trim()) return full.trim();
  const emailLocal = user.email?.split("@")[0]?.trim();
  return emailLocal || "Caregiver";
}

function initialsFromAnyName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  if (parts[0]) return parts[0].slice(0, 2).toUpperCase();
  return "CG";
}

export default async function DashboardPage({ searchParams }: Props) {
  const sp = await searchParams;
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
  const selected = hasProfiles
    ? resolveActiveProfileOrRedirect(
        list.map((p) => ({
          id: p.id,
          full_name: p.full_name,
          date_of_birth: p.date_of_birth,
        })),
        readParam(sp.profileId),
        "/dashboard",
      )
    : null;
  const activeProfileId = selected?.id ?? defaultProfileId;
  const firstProfile = list.find((p) => p.id === activeProfileId) ?? list[0] ?? null;
  const firstName = firstProfile?.full_name?.trim().split(/\s+/)[0] || "Profile";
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
      .select("id, profile_id, author_id, parent_id, content, created_at, author_name")
      .in("profile_id", profileIds)
      .order("created_at", { ascending: false })
      .limit(10);
    recentNotes = (feedRows ?? []) as NoteFeedRow[];
  }

  const todayYmd = formatLocalYmd(now);
  const doseTodayByProfile: Record<string, { medication_id: string; taken: boolean | null }[]> = {};
  const latestBpByProfile: Record<string, { systolic: number; diastolic: number; notes: string | null } | null> = {};
  const latestBsByProfile: Record<
    string,
    {
      blood_sugar_value: number;
      blood_sugar_unit: string | null;
      blood_sugar_context: string | null;
      notes: string | null;
    } | null
  > = {};
  const latestBpAtByProfile: Record<string, string | null> = {};
  const latestBsAtByProfile: Record<string, string | null> = {};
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
      .select(
        "profile_id, vital_type, systolic, diastolic, blood_sugar_value, blood_sugar_unit, blood_sugar_context, measured_at, notes",
      )
      .in("profile_id", profileIds)
      .order("measured_at", { ascending: false });

    for (const v of vitalDash ?? []) {
      const pid = (v as { profile_id: string }).profile_id;
      const vt = (v as { vital_type: string }).vital_type;
      const notesVal = (v as { notes: string | null }).notes ?? null;
      if (vt === "blood_pressure" && latestBpByProfile[pid] == null) {
        const systolic = (v as { systolic: number | null }).systolic;
        const diastolic = (v as { diastolic: number | null }).diastolic;
        if (systolic != null && diastolic != null) {
          latestBpByProfile[pid] = { systolic, diastolic, notes: notesVal };
          latestBpAtByProfile[pid] = (v as { measured_at: string | null }).measured_at ?? null;
        }
      }
      if (vt === "blood_sugar" && latestBsByProfile[pid] == null) {
        const val = (v as { blood_sugar_value: number | null }).blood_sugar_value;
        if (val != null) {
          latestBsByProfile[pid] = {
            blood_sugar_value: val,
            blood_sugar_unit: (v as { blood_sugar_unit: string | null }).blood_sugar_unit,
            blood_sugar_context: (v as { blood_sugar_context: string | null }).blood_sugar_context,
            notes: notesVal,
          };
          latestBsAtByProfile[pid] = (v as { measured_at: string | null }).measured_at ?? null;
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

  // Preventive care alerts
  let preventiveCareOverdueCount = 0;
  let preventiveCareDueSoonCount = 0;
  if (activeProfileId) {
    const { data: pcAlerts } = await getPreventiveCareAlerts(activeProfileId);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    for (const item of pcAlerts ?? []) {
      if (!item.next_due_date) continue;
      const due = new Date(item.next_due_date);
      if (due < today) {
        preventiveCareOverdueCount += 1;
      } else {
        preventiveCareDueSoonCount += 1;
      }
    }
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

  // Active-profile briefing data for the new dashboard shell.
  const todayStart = startOfDay(now);
  const tomorrowStart = new Date(todayStart);
  tomorrowStart.setDate(tomorrowStart.getDate() + 1);
  let dueMedicationCount = 0;
  let hasOverdueMeds = false;
  let unreadFeedCount = 0;
  let hasRecentVitals = false;
  let adherencePercent: number | null = null;
  let medicationsDueToday: MedicationDueTodayItem[] = [];
  let appointmentToday:
    | { title: string; time: string; provider: string | null; location: string | null }
    | null = null;
  let allProfiles: AllProfileItem[] = [];
  let upcomingAppointments30Days = 0;
  let activeMedicationCount = 0;
  let activeCircleMemberCount = 0;
  let isFirstUse = false;
  let recentCareFeedNotes: Array<{
    id: string;
    authorName: string;
    authorRole: string | null;
    content: string;
    createdAt: string;
    replyCount: number;
    isUnread: boolean;
  }> = [];
  let bpTrend: number[] = [];
  let bsTrend: number[] = [];

  let unreadFeedPostedBy: string | null = null;
  let takenMedicationIds: string[] = [];

  if (activeProfileId) {
    const todayStr = new Date().toISOString().slice(0, 10);
    const { data: dueDoses } = await supabase
      .from("medication_doses")
      .select("medication_id, taken, scheduled_time, medications(name, dosage, frequency, refills_remaining)")
      .eq("profile_id", activeProfileId)
      .eq("scheduled_date", todayYmd)
      .neq("taken", true);

    const dueRows = (dueDoses ?? []) as {
      medication_id: string;
      taken: boolean | null;
      scheduled_time: string | null;
      medications?: { name?: string | null; dosage?: string | null; frequency?: string | null; refills_remaining?: number | null } | null;
    }[];
    dueMedicationCount = dueRows.length;
    hasOverdueMeds = dueRows.some((row) => {
      if (!row.scheduled_time) return false;
      const [hoursRaw, minutesRaw] = row.scheduled_time.split(":");
      const h = Number(hoursRaw);
      const m = Number(minutesRaw ?? "0");
      if (Number.isNaN(h) || Number.isNaN(m)) return false;
      const scheduled = new Date(now);
      scheduled.setHours(h, m, 0, 0);
      return scheduled.getTime() < now.getTime();
    });
    if (dueRows.length > 0) {
      medicationsDueToday = dueRows
        .map((row) => ({
          id: row.medication_id,
          profileId: activeProfileId,
          name: row.medications?.name?.trim() || "Medication",
          frequency: row.medications?.frequency ?? null,
          dosage: row.medications?.dosage?.trim() || null,
          scheduledTime: row.scheduled_time ?? undefined,
          refillsRemaining: row.medications?.refills_remaining ?? null,
        }));
    } else {
      const { data: fallbackMeds } = await supabase
        .from("medications")
        .select("id, name, dosage, frequency, refills_remaining")
        .eq("profile_id", activeProfileId)
        .eq("is_active", true);
      medicationsDueToday = ((fallbackMeds ?? []) as { id: string; name: string; dosage: string | null; frequency: string | null; refills_remaining: number | null }[]).map((m) => ({
        id: m.id,
        profileId: activeProfileId,
        name: m.name,
        frequency: m.frequency ?? null,
        dosage: m.dosage,
        refillsRemaining: m.refills_remaining ?? null,
      }));
    }
    const todayDosesResult = await getTodayDoses(activeProfileId, todayStr);
    takenMedicationIds = todayDosesResult.takenMedicationIds;
    if (dueMedicationCount === 0 && medicationsDueToday.length > 0) {
      dueMedicationCount = medicationsDueToday.length;
    }

    const { data: apptRows } = await supabase
      .from("appointments")
      .select("id, profile_id, title, appointment_date, doctor_name, location")
      .eq("profile_id", activeProfileId)
      .gte("appointment_date", todayStart.toISOString())
      .lt("appointment_date", tomorrowStart.toISOString())
      .order("appointment_date", { ascending: true })
      .limit(1);
    const todayAppointments = (apptRows ?? []) as TodayAppointmentRow[];
    if (todayAppointments[0]) {
      const firstAppt = todayAppointments[0];
      const t = new Date(firstAppt.appointment_date);
      appointmentToday = {
        title: firstAppt.title,
        time: Number.isNaN(t.getTime())
          ? "Time TBD"
          : t.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
        provider: firstAppt.doctor_name?.trim() || null,
        location: firstAppt.location?.trim() || null,
      };
    }

    activeMedicationCount = (medsByProfile[activeProfileId] ?? []).filter((m) => m.is_active === true).length;
    activeCircleMemberCount = circleCountByProfile[activeProfileId] ?? 0;

    const in30Iso = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000).toISOString();
    const { count: upcomingCount } = await supabase
      .from("appointments")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", activeProfileId)
      .gte("appointment_date", now.toISOString())
      .lte("appointment_date", in30Iso);
    upcomingAppointments30Days = upcomingCount ?? 0;

    const sevenDaysAgoForAdherence = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    );

    // Fetch taken doses in last 7 days
    const { data: weekDoseRows } = await supabase
      .from("medication_doses")
      .select("taken, scheduled_date, medication_id")
      .eq("profile_id", activeProfileId)
      .gte("scheduled_date", formatLocalYmd(sevenDaysAgoForAdherence))
      .lte("scheduled_date", todayYmd);

    // Fetch active medications with frequency for expected dose calculation
    const { data: activeMedRows } = await supabase
      .from("medications")
      .select("id, frequency")
      .eq("profile_id", activeProfileId)
      .eq("is_active", true);

    // Map frequency to doses per day
    const DOSES_PER_DAY: Record<string, number> = {
      "Once daily": 1,
      "Twice daily": 2,
      "Three times daily": 3,
      "Four times daily": 4,
      "Every 8 hours": 3,
      "Every 6 hours": 4,
      "As needed": 0,
      Weekly: 0,
      Monthly: 0,
    };

    // Calculate expected doses over 7 days
    const expectedDoses = (activeMedRows ?? []).reduce(
      (sum, med) => {
        const dosesPerDay = med.frequency
          ? (DOSES_PER_DAY[med.frequency] ?? 1)
          : 1;
        return sum + dosesPerDay * 7;
      },
      0
    );

    // Calculate taken doses
    const weekRows = (weekDoseRows ?? []) as {
      taken: boolean | null;
      scheduled_date: string;
      medication_id: string;
    }[];
    const takenCount = weekRows.filter(
      (r) => r.taken === true
    ).length;

    if (expectedDoses > 0) {
      adherencePercent = Math.min(
        100,
        Math.round((takenCount / expectedDoses) * 100)
      );
    }

    const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const { count: unreadCount } = await supabase
      .from("notes")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", activeProfileId)
      .eq("is_deleted", false)
      .neq("author_id", user.id)
      .gte("created_at", sevenDaysAgoIso);
    unreadFeedCount = unreadCount ?? 0;
    if (unreadFeedCount > 0) {
      const { data: latestUnread } = await supabase
        .from("notes")
        .select("author_name")
        .eq("profile_id", activeProfileId)
        .eq("is_deleted", false)
        .neq("author_id", user.id)
        .gte("created_at", sevenDaysAgoIso)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      unreadFeedPostedBy = (latestUnread as { author_name?: string | null } | null)?.author_name ?? null;
    }

    const threeDaysAgoIso = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
    const { count: recentVitalsCount } = await supabase
      .from("health_vitals")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", activeProfileId)
      .gte("measured_at", threeDaysAgoIso);
    hasRecentVitals = (recentVitalsCount ?? 0) > 0;
    isFirstUse =
      activeMedicationCount === 0 &&
      upcomingAppointments30Days === 0 &&
      !hasRecentVitals &&
      firstProfile != null &&
      new Date(firstProfile.created_at).getTime() > Date.now() - 7 * 24 * 60 * 60 * 1000;

    const { data: activeProfileNotesRaw } = await supabase
      .from("notes")
      .select("id, profile_id, author_id, author_name, content, created_at, parent_id")
      .eq("profile_id", activeProfileId)
      .eq("is_deleted", false)
      .order("created_at", { ascending: false })
      .limit(24);
    const activeNotes = (activeProfileNotesRaw ?? []) as NoteFeedRow[];
    const topLevel = activeNotes.filter((n) => !n.parent_id).slice(0, 3);
    const replyCountById = new Map<string, number>();
    for (const note of activeNotes) {
      if (note.parent_id) replyCountById.set(note.parent_id, (replyCountById.get(note.parent_id) ?? 0) + 1);
    }

    const authorIds = Array.from(new Set(topLevel.map((n) => n.author_id)));
    const roleByUser = new Map<string, string | null>();
    if (authorIds.length > 0) {
      const { data: memberRows } = await supabase
        .from("care_circle_members")
        .select("user_id, role")
        .eq("profile_id", activeProfileId)
        .in("user_id", authorIds);
      for (const row of memberRows ?? []) {
        roleByUser.set((row as { user_id: string }).user_id, (row as { role: string | null }).role);
      }
    }

    recentCareFeedNotes = topLevel.map((n) => ({
      id: n.id,
      authorName: n.author_name?.trim() || "Care Team",
      authorRole: n.author_id === user.id ? "You" : roleByUser.get(n.author_id) ?? null,
      content: n.content,
      createdAt: n.created_at,
      replyCount: replyCountById.get(n.id) ?? 0,
      isUnread: n.author_id !== user.id && new Date(n.created_at).getTime() >= new Date(sevenDaysAgoIso).getTime(),
    }));

    const { data: bpRowsRaw } = await supabase
      .from("health_vitals")
      .select("systolic")
      .eq("profile_id", activeProfileId)
      .eq("vital_type", "blood_pressure")
      .not("systolic", "is", null)
      .order("measured_at", { ascending: false })
      .limit(7);
    bpTrend = ((bpRowsRaw ?? []) as { systolic: number | null }[])
      .map((r) => r.systolic)
      .filter((v): v is number => v != null)
      .reverse();

    const { data: bsRowsRaw } = await supabase
      .from("health_vitals")
      .select("blood_sugar_value")
      .eq("profile_id", activeProfileId)
      .eq("vital_type", "blood_sugar")
      .not("blood_sugar_value", "is", null)
      .order("measured_at", { ascending: false })
      .limit(7);
    bsTrend = ((bsRowsRaw ?? []) as { blood_sugar_value: number | null }[])
      .map((r) => r.blood_sugar_value)
      .filter((v): v is number => v != null)
      .reverse();
  }

  const { data: memberProfileRows } = await supabase
    .from("care_circle_members")
    .select("profile_id")
    .eq("user_id", user.id);
  const memberProfileIds = Array.from(
    new Set(((memberProfileRows ?? []) as { profile_id: string | null }[]).map((r) => r.profile_id).filter(Boolean)),
  ) as string[];

  const { data: ownedProfilesRows } = await supabase
    .from("care_profiles")
    .select("id, full_name, is_self, relationship, date_of_birth, photo_url, created_at")
    .eq("owner_id", user.id)
    .order("created_at", { ascending: true });
  const { data: memberProfilesRows } = memberProfileIds.length
    ? await supabase
        .from("care_profiles")
        .select("id, full_name, is_self, relationship, date_of_birth, photo_url, created_at")
        .in("id", memberProfileIds)
        .order("created_at", { ascending: true })
    : { data: [] as unknown[] };

  const allProfilesById = new Map<string, AllProfileItem>();
  const allProfileRows = [
    ...((ownedProfilesRows ?? []) as {
      id: string;
      full_name: string;
      is_self: boolean | null;
      relationship: string | null;
      date_of_birth: string | null;
      photo_url: string | null;
      created_at: string;
    }[]),
    ...((memberProfilesRows ?? []) as {
      id: string;
      full_name: string;
      is_self: boolean | null;
      relationship: string | null;
      date_of_birth: string | null;
      photo_url: string | null;
      created_at: string;
    }[]),
  ];

  const signedPhotoUrlByPath = new Map<string, string | null>();
  const uniquePhotoPaths = Array.from(
    new Set(
      allProfileRows
        .map((row) => row.photo_url?.trim() ?? "")
        .filter((photoPath) => photoPath.length > 0),
    ),
  );
  await Promise.all(
    uniquePhotoPaths.map(async (photoPath) => {
      const { data } = await supabase.storage.from("profile-photos").createSignedUrl(photoPath, 300);
      signedPhotoUrlByPath.set(photoPath, data?.signedUrl ?? null);
    }),
  );

  for (const row of allProfileRows) {
    const rawPath = row.photo_url?.trim() ?? "";
    allProfilesById.set(row.id, {
      id: row.id,
      fullName: row.full_name,
      isSelf: Boolean(row.is_self),
      relationship: row.relationship,
      dateOfBirth: row.date_of_birth,
      photoUrl: rawPath ? signedPhotoUrlByPath.get(rawPath) ?? null : null,
    });
  }
  allProfiles = Array.from(allProfilesById.values());

  const latestBP = activeProfileId && latestBpByProfile[activeProfileId]
    ? {
        systolic: latestBpByProfile[activeProfileId]!.systolic,
        diastolic: latestBpByProfile[activeProfileId]!.diastolic,
        recordedAt: latestBpAtByProfile[activeProfileId] ?? null,
        notes: latestBpByProfile[activeProfileId]!.notes ?? null,
      }
    : null;
  const latestBS = activeProfileId && latestBsByProfile[activeProfileId]
    ? {
        value: latestBsByProfile[activeProfileId]!.blood_sugar_value,
        unit: latestBsByProfile[activeProfileId]!.blood_sugar_unit ?? "mg/dL",
        recordedAt: latestBsAtByProfile[activeProfileId] ?? null,
        notes: latestBsByProfile[activeProfileId]!.notes ?? null,
      }
    : null;
  const caregiverName = userNameFromUser(user);
  const caregiverInitials = initialsFromAnyName(caregiverName);
  const nextAppointmentWithin7Days = (() => {
    const next = nextAppointmentByProfile[activeProfileId];
    if (!next) return null;
    const days = daysUntilAppointment(next.appointment_date, now);
    if (days == null || days > 7) return null;
    const d = new Date(next.appointment_date);
    const dateLabel = Number.isNaN(d.getTime())
      ? "Soon"
      : d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    return { title: next.title, dateLabel };
  })();

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-[24px] pt-6 sm:pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {profilesError && (
          <p className="mb-6 rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
            We could not load care profiles right now. Refresh the page or try again shortly.
          </p>
        )}

        {!profilesError && !hasProfiles && <EmptyDashboard />}

        {!profilesError && hasProfiles ? (
          <>
            {isFirstUse ? <FirstUseBanner firstName={firstName} /> : null}
            <PreventiveCareBanner
              overdueCount={preventiveCareOverdueCount}
              dueSoonCount={preventiveCareDueSoonCount}
              profileId={activeProfileId}
            />
            <HealthTrendAlerts
              bpTrend={bpTrend}
              bsTrend={bsTrend}
              adherencePercent={adherencePercent}
            />
            <DashboardBriefingShell
            overdueCount={totalOverdueBills}
            dueSoonCount={totalDueSoonBills}
            isSelfProfile={Boolean(firstProfile?.is_self)}
            caregiverName={caregiverName}
            caregiverInitials={caregiverInitials}
            profiles={allProfiles}
            activeProfileId={activeProfileId}
            medicationsDueToday={medicationsDueToday}
            takenMedicationIds={takenMedicationIds}
            medicationsDueTodayCount={dueMedicationCount}
            hasOverdueMeds={dueMedicationCount > 0 && hasOverdueMeds}
            appointmentToday={appointmentToday}
            nextAppointmentWithin7Days={nextAppointmentWithin7Days}
            unreadFeedCount={unreadFeedCount}
            unreadFeedPostedBy={unreadFeedPostedBy}
            latestBP={latestBP}
            latestBS={latestBS}
            vitalsRecent={hasRecentVitals}
            adherencePercent={adherencePercent}
            activeMedicationCount={activeMedicationCount}
            upcomingAppointments30Days={upcomingAppointments30Days}
            activeCircleMemberCount={activeCircleMemberCount}
            recentCareFeedNotes={recentCareFeedNotes}
            bpTrend={bpTrend}
            bsTrend={bsTrend}
            checklistSlot={
              !checklistDismissed ? (
                <GettingStartedChecklist items={checklistItems} dismissed={checklistDismissed} />
              ) : null
            }
            />
          </>
        ) : null}
      </div>
    </main>
  );
}
