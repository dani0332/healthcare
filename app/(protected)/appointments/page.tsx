import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppointmentsCalendar, type AppointmentCalendarRow } from "@/components/appointments/appointments-calendar";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";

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

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = ((profile.full_name as string) ?? "").trim() || "This profile";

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

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          {elderName}&apos;s Appointments
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Keep upcoming visits visible so everyone in the care circle can plan ahead.
        </p>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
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
            <div className="rounded-xl border border-[#7BAE8A]/25 bg-white px-5 py-8 text-center">
              <p className="text-lg font-semibold text-[#1a2e22]">No appointments yet</p>
              <p className="mt-2 text-sm text-[#5c6d5f]">
                Add the first appointment to keep important visits in one place.
              </p>
              <Link
                href={`/appointments/new?profileId=${encodeURIComponent(profileId)}`}
                className="mt-5 inline-flex items-center justify-center rounded-lg bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
              >
                Add first appointment
              </Link>
            </div>
          ) : (
            <AppointmentsCalendar profileId={profileId} appointments={appointments as AppointmentCalendarRow[]} />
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
