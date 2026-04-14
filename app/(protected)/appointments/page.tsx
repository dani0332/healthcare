import Link from "next/link";
import { deleteAppointment } from "@/app/actions/appointment";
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

function monthHeading(dateValue: string) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "Unknown month";
  return date.toLocaleString(undefined, { month: "long", year: "numeric" }).toUpperCase();
}

function dayLabel(dateValue: string) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, { weekday: "short", day: "numeric" });
}

function timeLabel(dateValue: string) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "Time TBD";
  return date.toLocaleString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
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

  const byMonth = new Map<string, AppointmentRow[]>();
  for (const appt of appointments) {
    const key = monthHeading(appt.appointment_date);
    const current = byMonth.get(key) ?? [];
    current.push(appt);
    byMonth.set(key, current);
  }

  const nowIso = new Date().toISOString();

  return (
    <main className="min-h-screen bg-white">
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
            <div className="space-y-8">
              {Array.from(byMonth.entries()).map(([month, items]) => (
                <section key={month}>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
                    {month}
                  </h2>
                  <ul className="mt-3 space-y-3">
                    {items.map((appt) => {
                      const isPast = appt.appointment_date < nowIso;
                      return (
                        <li
                          key={appt.id}
                          className={`rounded-xl border border-[#7BAE8A]/20 bg-white px-4 py-3 shadow-sm ${isPast ? "opacity-50" : ""}`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-[#1a2e22]">
                                <span className="text-[#45785A]">{dayLabel(appt.appointment_date)}</span>{" "}
                                — {appt.title}
                              </p>
                              <p className="mt-1 text-sm text-[#2d4a38]">
                                {appt.doctor_name?.trim()
                                  ? `${appt.doctor_name} @ ${timeLabel(appt.appointment_date)}`
                                  : timeLabel(appt.appointment_date)}
                              </p>
                              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                                {appt.specialty?.trim() && (
                                  <span className="rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/12 px-2.5 py-0.5 font-semibold text-[#8b4a24]">
                                    {appt.specialty}
                                  </span>
                                )}
                                {appt.location?.trim() && (
                                  <span className="text-[#5c6d5f]">{appt.location}</span>
                                )}
                              </div>
                              {appt.notes?.trim() && (
                                <p className="mt-2 text-sm text-[#5c6d5f]">
                                  {appt.notes}
                                </p>
                              )}
                            </div>
                            <form action={deleteAppointment.bind(null, appt.id)}>
                              <button
                                type="submit"
                                className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2]"
                              >
                                Delete
                              </button>
                            </form>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>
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
