import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getOrSeedPreventiveCare } from "@/app/actions/preventive-care";
import { getTodos } from "@/app/actions/todos";
import { AppointmentsCalendar, type AppointmentCalendarRow } from "@/components/appointments/appointments-calendar";
import { TodosClient } from "@/components/todos/todos-client";
import { PreventiveCareTab } from "@/components/preventive-care/preventive-care-tab";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { EmptyAppointments } from "@/components/empty-states/EmptyAppointments";
import { getLabels } from "@/lib/mode-labels";

export const dynamic = 'force-dynamic';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type AppointmentRow = {
  id: string;
  profile_id: string;
  title: string;
  doctor_name: string | null;
  specialty: string | null;
  location: string | null;
  appointment_date: string;
  notes: string | null;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AppointmentsPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/appointments");
  const profileId = active.id;
  const activeTab = readParam(q.tab) === "preventive"
    ? "preventive"
    : readParam(q.tab) === "todos"
    ? "todos"
    : "upcoming";

  const isOnboarding = readParam(q.onboarding) === "true";

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id, is_self")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = ((profile.full_name as string) ?? "").trim() || "This profile";
  const firstName = elderName.split(/\s+/)[0] ?? "Profile";
  const labels = getLabels({
    firstName,
    isSelf: Boolean((profile as { is_self?: boolean | null }).is_self),
  });

  let appointments: AppointmentRow[] = [];
  let appointmentsError = false;

  const { data, error } = await supabase
    .from("appointments")
    .select("id, profile_id, title, doctor_name, specialty, location, appointment_date, notes")
    .eq("profile_id", profileId)
    .order("appointment_date", { ascending: true });

  if (error) {
    appointmentsError = true;
  } else {
    appointments = (data ?? []) as AppointmentRow[];
  }

  const { data: preventiveCareData } = await getOrSeedPreventiveCare(profileId);
  const preventiveCare = preventiveCareData ?? [];
  const { data: todos } = await getTodos(profileId);

  const { data: memberRows } = await supabase
    .from("care_circle_members")
    .select("email, full_name, status")
    .eq("profile_id", profileId)
    .eq("status", "active");

  const seen = new Set<string>();
  const circleMembers = (memberRows ?? [])
    .filter((m) => {
      if (seen.has(m.email as string)) return false;
      seen.add(m.email as string);
      return true;
    })
    .map((m) => ({
      email: m.email as string,
      full_name: m.full_name as string,
    }));

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          {labels.appointments}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Keep upcoming visits visible so everyone in the care circle can plan ahead.
        </p>

        {isOnboarding && (
          <div className="mb-6 rounded-2xl border border-[#F2A97E]/40 bg-[#FDF3EC] px-5 py-4">
            <p className="text-sm font-semibold text-[#1A2E22]">Let&apos;s add your first appointment</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said appointments were your biggest concern. Add upcoming visits here so nothing gets missed —
              dates, doctors, and reminders all in one place.
            </p>
          </div>
        )}

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        {/* Tab bar */}
        <div className="mt-8 flex gap-1 rounded-2xl border border-[#E8E0D8] bg-white p-1.5 shadow-sm">
          <Link
            href={`/appointments?profileId=${encodeURIComponent(profileId)}&tab=upcoming`}
            className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition-all duration-200 ${
              activeTab === "upcoming"
                ? "bg-[#7BAE8A] text-white shadow-sm"
                : "text-[#5C6D5F] hover:bg-[#F3EEE8]"
            }`}
          >
            Upcoming
          </Link>
          <Link
            href={`/appointments?profileId=${encodeURIComponent(profileId)}&tab=todos`}
            className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition-all duration-200 ${
              activeTab === "todos"
                ? "bg-[#7BAE8A] text-white shadow-sm"
                : "text-[#5C6D5F] hover:bg-[#F3EEE8]"
            }`}
          >
            To-Dos
          </Link>
          <Link
            href={`/appointments?profileId=${encodeURIComponent(profileId)}&tab=preventive`}
            className={`flex-1 rounded-xl py-2.5 text-center text-sm font-semibold transition-all duration-200 ${
              activeTab === "preventive"
                ? "bg-[#7BAE8A] text-white shadow-sm"
                : "text-[#5C6D5F] hover:bg-[#F3EEE8]"
            }`}
          >
            Preventive Care
          </Link>
        </div>

        {/* Tab content */}
        <div className="mt-5">
          {activeTab === "upcoming" ? (
            <div className="rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
              <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
                <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
                <Link
                  href={`/appointments/new?profileId=${encodeURIComponent(profileId)}`}
                  className="inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#6a9e7a]"
                >
                  Add appointment
                </Link>
              </div>

              {appointmentsError ? (
                <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                  We could not load appointments right now. Please refresh and try again.
                </p>
              ) : appointments.length === 0 ? (
                <EmptyAppointments
                  profileId={profileId}
                  isSelf={Boolean((profile as { is_self?: boolean | null }).is_self)}
                  firstName={firstName}
                />
              ) : (
                <AppointmentsCalendar profileId={profileId} appointments={appointments as AppointmentCalendarRow[]} />
              )}
            </div>
          ) : activeTab === "todos" ? (
            <div className="mt-5">
              <TodosClient
                key={profileId}
                initialTodos={todos ?? []}
                profiles={profiles}
                circleMembers={circleMembers}
                defaultProfileId={profileId}
              />
            </div>
          ) : (
            <PreventiveCareTab
              key={profileId}
              profileId={profileId}
              initialData={preventiveCare}
            />
          )}
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href="/dashboard" className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
