import Link from "next/link";
import { AppointmentForm } from "@/components/appointments/appointment-form";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NewAppointmentPage({ searchParams }: Props) {
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">
          Add appointment
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Track important medical visits so your care circle can stay aligned and prepared.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          {profileId ? (
            <AppointmentForm profileId={profileId} />
          ) : (
            <div className="rounded-xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-4 py-5 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Choose a care profile first</p>
              <p className="mt-2 leading-relaxed">
                Open the dashboard and use <span className="font-semibold">View appointments</span>{" "}
                on a profile, or add{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#1a2e22]">
                  ?profileId=
                </code>{" "}
                to the URL with a valid profile id.
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6a9e7a]"
              >
                Go to dashboard
              </Link>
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
