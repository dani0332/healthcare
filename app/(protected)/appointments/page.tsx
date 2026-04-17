import Link from "next/link";
import { AppointmentsCalendar, type AppointmentCalendarRow } from "@/components/appointments/appointments-calendar";
import { createClient } from "@/lib/supabase/server";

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
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";
  const supabase = await createClient();

  let appointments: AppointmentRow[] = [];
  let appointmentsError = false;

  if (profileId) {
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
  }

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">
          Appointments
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Keep upcoming visits visible so everyone in the care circle can plan ahead.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
            {profileId && (
              <Link
                href={`/appointments/new?profileId=${encodeURIComponent(profileId)}`}
                className="inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#6a9e7a]"
              >
                Add appointment
              </Link>
            )}
          </div>

          {!profileId ? (
            <div className="rounded-xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-4 py-5 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Choose a care profile first</p>
              <p className="mt-2 leading-relaxed">
                Open the dashboard and select <span className="font-semibold">View appointments</span>{" "}
                for a profile, or add{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#1a2e22]">
                  ?profileId=
                </code>{" "}
                to this URL.
              </p>
            </div>
          ) : appointmentsError ? (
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
            <AppointmentsCalendar
              profileId={profileId}
              appointments={appointments as AppointmentCalendarRow[]}
            />
          )}
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link
            href="/dashboard"
            className="font-medium text-[#45785A] underline-offset-2 hover:underline"
          >
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
