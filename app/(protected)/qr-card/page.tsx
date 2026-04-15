import Link from "next/link";
import { headers } from "next/headers";
import { QrCardContent } from "@/components/qr/qr-card-content";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ProfileRow = {
  id: string;
  full_name: string | null;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function QrCardPage({ searchParams }: Props) {
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";

  const headersList = await headers();
  const host = headersList.get("host") || "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;
  const qrUrl = profileId ? `${baseUrl}/api/emergency/${profileId}` : "";

  let elderName = "Care profile";
  let profileError = false;

  if (profileId) {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("care_profiles")
      .select("id, full_name")
      .eq("id", profileId)
      .single();

    if (error) {
      profileError = true;
    } else {
      elderName = ((data as ProfileRow).full_name ?? "Care profile").trim() || "Care profile";
    }
  }

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">QR Emergency Card</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Print this card and keep it accessible for first responders.
        </p>

        <div className="mt-8">
          {!profileId ? (
            <div className="rounded-2xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-5 py-6 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Choose a care profile first</p>
              <p className="mt-2">
                Go to your dashboard and open <span className="font-semibold">QR Card</span> from a
                profile.
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6a9e7a]"
              >
                Go to dashboard
              </Link>
            </div>
          ) : profileError ? (
            <div className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-5 py-6 text-sm text-[#7a3d32]">
              We could not find this profile. Please return to dashboard and try again.
            </div>
          ) : (
            <QrCardContent elderName={elderName} qrUrl={qrUrl} />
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
