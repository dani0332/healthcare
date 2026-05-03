import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { headers } from "next/headers";
import { QrCardContent } from "@/components/qr/qr-card-content";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { getQrVisibility } from '@/app/actions/qr-visibility'
import { QrCardVisibilityWrapper } from '@/components/qr-card/qr-card-visibility-wrapper'
import { QrVisibilityControls } from '@/components/qr-card/qr-visibility-controls'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function QrCardPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/qr-card");
  const profileId = active.id;
  const isOnboarding = readParam(q.onboarding) === "true";

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = ((profile.full_name as string) ?? "").trim() || "Care profile";
  const visibility = await getQrVisibility(profileId)
  const { data: qrMeta } = await supabase
    .from('qr_visibility')
    .select('emergency_token')
    .eq('profile_id', profileId)
    .maybeSingle()
  let emergencyToken = (qrMeta?.emergency_token as string | null) ?? null

  if (!emergencyToken) {
    const { nanoid } = await import('nanoid')
    const newToken = nanoid(32)
    await supabase
      .from('qr_visibility')
      .upsert(
        { profile_id: profileId, emergency_token: newToken },
        { onConflict: 'profile_id' }
      )
    emergencyToken = newToken
  }

  const { data: fullProfile } = await supabase
    .from('care_profiles')
    .select('full_name, date_of_birth, blood_type, medical_conditions, allergies, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, primary_care_doctor, primary_care_doctor_phone, insurance_provider, insurance_policy_number, pinned_notes, updated_at')
    .eq('id', profileId)
    .single()

  const lastUpdated = fullProfile?.updated_at
    ? new Date(fullProfile.updated_at).toLocaleDateString(
        'en-US',
        { month: 'long', day: 'numeric', year: 'numeric' }
      )
    : null

  const { data: medicationRows } = await supabase
    .from('medications')
    .select('name, dosage, frequency, prescribing_doctor, pharmacy')
    .eq('profile_id', profileId)
    .eq('is_active', true)
    .order('name', { ascending: true })

  const medications = (medicationRows ?? []) as {
    name: string
    dosage: string | null
    frequency: string | null
    prescribing_doctor: string | null
    pharmacy: string | null
  }[]

  const headersList = await headers();
  const host = headersList.get("host") || "localhost:3000";
  const protocol = host.includes("localhost") ? "http" : "https";
  const baseUrl = `${protocol}://${host}`;
  const qrUrl = emergencyToken
    ? `${baseUrl}/api/emergency/${emergencyToken}`
    : null;

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          QR card for {elderName}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Print this card and keep it accessible for first responders.
        </p>

        {isOnboarding && (
          <div className="mb-6 rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm">
            <p className="text-sm font-semibold text-[#1A2E22]">Let&apos;s set up your emergency card</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said emergency information was your biggest concern. Configure what first responders can see when
              they scan your QR code — it could save a life.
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

        <div className="mt-8">
          {qrUrl ? (
            <QrCardContent
              elderName={elderName}
              qrUrl={qrUrl}
              lastUpdated={lastUpdated}
            />
          ) : (
            <p className="text-sm text-[#5C6D5F]">
              Save your emergency card settings to generate a QR code.
            </p>
          )}
        </div>

        {fullProfile ? (
          <div className="mt-6">
            <QrCardVisibilityWrapper
              profileId={profileId}
              initialVisibility={visibility}
              profile={{
                full_name: fullProfile.full_name ?? '',
                date_of_birth: fullProfile.date_of_birth ?? null,
                blood_type: fullProfile.blood_type ?? null,
                medical_conditions: fullProfile.medical_conditions ?? null,
                allergies: fullProfile.allergies ?? null,
                emergency_contact_name: fullProfile.emergency_contact_name ?? null,
                emergency_contact_phone: fullProfile.emergency_contact_phone ?? null,
                emergency_contact_relationship: fullProfile.emergency_contact_relationship ?? null,
                primary_care_doctor: fullProfile.primary_care_doctor ?? null,
                primary_care_doctor_phone: fullProfile.primary_care_doctor_phone ?? null,
                insurance_provider: fullProfile.insurance_provider ?? null,
                insurance_policy_number: fullProfile.insurance_policy_number ?? null,
                pinned_notes: fullProfile.pinned_notes ?? null,
              }}
              medications={medications}
            />
          </div>
        ) : (
          <div className="mt-6">
            <QrVisibilityControls
              profileId={profileId}
              initialVisibility={visibility}
            />
          </div>
        )}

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
