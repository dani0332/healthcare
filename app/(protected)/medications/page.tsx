import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { deleteMedication, markMedicationInactive } from "@/app/actions/medication";
import { InteractionChecker } from "@/components/medications/interaction-checker";
import {
  MedicationActionToast,
  type MedicationToastAction,
} from "@/components/medications/medication-action-toast";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { parseLocalDate, startOfDay } from "@/lib/parse-local-date";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { EmptyMedications } from "@/components/empty-states/EmptyMedications";
import { getLabels } from "@/lib/mode-labels";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type MedicationRow = {
  id: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  pharmacy: string | null;
  refill_date: string | null;
  refills_remaining: number | null;
  side_effects: string | null;
  is_active: boolean | null;
};

function formatDisplayDate(value: string | null) {
  if (!value?.trim()) return null;
  const d = new Date(value.trim() + "T12:00:00");
  if (Number.isNaN(d.getTime())) return value.trim();
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

type RefillTone = "past" | "soon" | "ok" | "none";
type RefillUrgency = {
  barClass: string;
  label: string;
};

function refillTone(refillDate: string | null, now: Date): RefillTone {
  if (!refillDate?.trim()) return "none";
  const d = parseLocalDate(refillDate.trim());
  if (Number.isNaN(d.getTime())) return "none";
  const today = startOfDay(now);
  if (d < today) return "past";
  const diffMs = d.getTime() - today.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays <= 7) return "soon";
  return "ok";
}

function RefillBadge({ refillDate, now }: { refillDate: string | null; now: Date }) {
  const tone = refillTone(refillDate, now);
  const label = formatDisplayDate(refillDate);
  if (tone === "none") {
    return (
      <span className="inline-flex rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-medium text-[#8A9A8D]">
        Refill not set
      </span>
    );
  }
  const styles =
    tone === "past"
      ? "border-[#c45c4a]/40 bg-[#fdf4f2] text-[#9b4336]"
      : tone === "soon"
        ? "border-[#F2A97E]/50 bg-[#FDF0E8] text-[#8b4a24]"
        : "border-[#7BAE8A]/45 bg-[#EBF4EE] text-[#2d5c3d]";
  return (
    <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles}`}>
      Refill {label}
    </span>
  );
}

function refillUrgency(refillDate: string | null, now: Date): RefillUrgency | null {
  if (!refillDate?.trim()) return null;
  const d = parseLocalDate(refillDate.trim());
  if (Number.isNaN(d.getTime())) return null;
  const today = startOfDay(now);
  const daysUntilRefill = Math.ceil((d.getTime() - today.getTime()) / 86400000);

  if (daysUntilRefill > 14) return null;
  if (daysUntilRefill >= 8) {
    return {
      barClass: "bg-[#7BAE8A]",
      label: `Refill in ${daysUntilRefill} days`,
    };
  }
  if (daysUntilRefill >= 4) {
    return {
      barClass: "bg-[#F2A97E]",
      label: `Refill soon — ${daysUntilRefill} days left`,
    };
  }
  if (daysUntilRefill >= 1) {
    return {
      barClass: "bg-red-400",
      label: `Refill urgent — ${daysUntilRefill} days left`,
    };
  }
  return {
    barClass: "bg-red-500",
    label: "Refill overdue",
  };
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function MedicationCard({
  med,
  now,
  active,
  zipCode,
}: {
  med: MedicationRow;
  now: Date;
  active: boolean;
  zipCode: string | null;
}) {
  const urgency = refillUrgency(med.refill_date, now);
  const refillsRemaining = med.refills_remaining;
  const refillState =
    refillsRemaining == null
      ? null
      : refillsRemaining === 0
        ? "none"
        : refillsRemaining === 1
          ? "low"
          : "ok";

  return (
    <article
      className={`group relative rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all duration-200 hover:-translate-y-px ${
        active ? "" : "opacity-80"
      }`}
    >
      <Link
        href={`/medications/${encodeURIComponent(med.id)}`}
        aria-label={`View details for ${med.name}`}
        className="absolute inset-0 rounded-2xl"
      />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="relative z-10 min-w-0 flex-1">
          <h2 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-2xl">
            <Link
              href={`/medications/${encodeURIComponent(med.id)}`}
              className="relative z-10 rounded-sm underline-offset-2 hover:underline"
            >
              {toTitleCase(med.name)}
            </Link>
          </h2>
          <div className="mt-1 space-y-0.5">
            {med.dosage?.trim() ? (
              <p className="text-sm text-[#5C6D5F]">
                <span className="font-medium text-[#1A2E22]">Dose:</span>{" "}
                {med.dosage.trim()}
              </p>
            ) : null}
            {med.frequency?.trim() ? (
              <p className="text-sm text-[#5C6D5F]">
                <span className="font-medium text-[#1A2E22]">Frequency:</span>{" "}
                {med.frequency.trim()}
              </p>
            ) : null}
          </div>
          {med.prescribing_doctor?.trim() ? (
            <p className="mt-2 text-sm text-[#5C6D5F]">
              <span className="font-medium text-[#1A2E22]">Prescriber:</span> {med.prescribing_doctor.trim()}
            </p>
          ) : null}
          {med.pharmacy?.trim() ? (
            <p className="mt-1 text-sm text-[#5C6D5F]">
              <span className="font-medium text-[#1A2E22]">Pharmacy:</span> {med.pharmacy.trim()}
            </p>
          ) : null}
          {refillState ? (
            <div className="mt-2 border-t border-[#F0EAE4] pt-2">
              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex items-center gap-1.5">
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    className="h-3.5 w-3.5 text-[#5C6D5F]"
                    aria-hidden
                  >
                    <path d="M21 12a9 9 0 0 1-15.5 6.36M3 12a9 9 0 0 1 15.5-6.36" />
                    <path d="M3 17v1h1M20 6h1v1" />
                  </svg>
                  <span className="text-xs text-[#5C6D5F]">Refills remaining</span>
                </div>
                {refillState === "ok" ? (
                  <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-medium text-[#3B6B4E]">
                    {refillsRemaining} refills left
                  </span>
                ) : refillState === "low" ? (
                  <span className="rounded-full bg-[#FDF3EC] px-2 py-0.5 text-xs font-medium text-[#B06A2A]">
                    ⚠ 1 refill left — contact prescriber soon
                  </span>
                ) : (
                  <span className="rounded-full bg-[#FCEBEB] px-2 py-0.5 text-xs font-medium text-[#A32D2D]">
                    ✕ No refills remaining
                  </span>
                )}
              </div>
              {refillState === "none" ? (
                <p className="mt-1 text-xs text-[#A32D2D]">Contact your prescriber for a new prescription</p>
              ) : null}
            </div>
          ) : null}
          <div className="mt-3">
            <RefillBadge refillDate={med.refill_date} now={now} />
          </div>
        </div>
        <div className="relative z-20 flex shrink-0 flex-wrap gap-2">
          {zipCode && (
            <a
              href={`https://www.goodrx.com/${med.name
                .toLowerCase()
                .trim()
                .replace(/[^a-z0-9\s-]/g, '')
                .trim()
                .replace(/\s+/g, '-')
              }?location=${zipCode}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-medium text-[#5C6D5F] hover:border-[#7BAE8A] hover:text-[#1A2E22] transition-colors"
            >
              <svg
                className="h-3 w-3"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              Check local prices
            </a>
          )}
          {active ? (
            <form action={markMedicationInactive.bind(null, med.id)}>
              <button
                type="submit"
                className="rounded-full border border-[#7BAE8A]/40 bg-white px-3 py-1.5 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
              >
                Mark as inactive
              </button>
            </form>
          ) : null}
          <form action={deleteMedication.bind(null, med.id)}>
            <button
              type="submit"
              className="rounded-full border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-sm font-semibold text-[#9b4336] transition-all duration-200 hover:bg-[#fdf4f2]"
            >
              Delete
            </button>
          </form>
        </div>
      </div>
      {urgency ? (
        <div
          className={`absolute bottom-0 left-0 right-0 h-1 rounded-b-2xl ${urgency.barClass}`}
          title={urgency.label}
          aria-label={urgency.label}
        >
          <span className="pointer-events-none absolute bottom-2 right-3 whitespace-nowrap rounded bg-[#1A2E22]/80 px-2 py-0.5 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100">
            {urgency.label}
          </span>
        </div>
      ) : null}
    </article>
  );
}

export default async function MedicationsListPage({ searchParams }: Props) {
  const params = await searchParams;
  const medActionParam = readParam(params.medAction);
  const medAction: MedicationToastAction | null =
    medActionParam === "updated" ||
    medActionParam === "refilled" ||
    medActionParam === "inactive" ||
    medActionParam === "active" ||
    medActionParam === "deleted"
      ? medActionParam
      : null;

  const isOnboarding = readParam(params.onboarding) === "true";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(params.profileId), "/medications");
  const profileId = active.id;

  const { data: profile, error: profileError } = await supabase
    .from("care_profiles")
    .select("full_name, owner_id, is_self, zip_code")
    .eq("id", profileId)
    .single();

  if (profileError || !profile || profile.owner_id !== user.id) {
    redirect("/dashboard");
  }

  const elderName = (profile.full_name as string)?.trim() || "This profile";
  const firstName = elderName.split(/\s+/)[0] ?? "Profile";
  const labels = getLabels({
    firstName,
    isSelf: Boolean((profile as { is_self?: boolean | null }).is_self),
  });
  const zipCode = (profile?.zip_code as string | null) ?? null

  const { data: activeRows, error: medError } = await supabase
    .from("medications")
    .select(
      "id, name, dosage, frequency, prescribing_doctor, pharmacy, refill_date, refills_remaining, side_effects, is_active",
    )
    .eq("profile_id", profileId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  const { data: inactiveRows } = await supabase
    .from("medications")
    .select(
      "id, name, dosage, frequency, prescribing_doctor, pharmacy, refill_date, refills_remaining, side_effects, is_active",
    )
    .eq("profile_id", profileId)
    .eq("is_active", false)
    .order("name", { ascending: true });

  const activeMeds = (activeRows ?? []) as MedicationRow[];
  const inactiveMeds = (inactiveRows ?? []) as MedicationRow[];
  const now = new Date();
  const hasAny = activeMeds.length + inactiveMeds.length > 0;

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      {medAction ? <MedicationActionToast action={medAction} /> : null}
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] transition-colors hover:text-[#1A2E22]"
        >
          <span aria-hidden className="inline-block translate-y-px">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Back to dashboard
        </Link>

        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
            <h1 className="font-display mt-2 text-2xl font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-3xl">
              {labels.medications}
            </h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/medications/import?profileId=${encodeURIComponent(profileId)}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl border border-[#7BAE8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#45785A] shadow-sm transition-all duration-200 hover:bg-[#EBF4EE]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Import medications
            </Link>
            <Link
              href={`/medications/new?profileId=${encodeURIComponent(profileId)}`}
              className="inline-flex items-center justify-center rounded-2xl bg-[#F2A97E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:opacity-95"
            >
              Add medication
            </Link>
          </div>
        </div>

        {isOnboarding && (
          <div className="mb-6 rounded-2xl border border-[#7BAE8A]/30 bg-[#EBF4EE] px-5 py-4">
            <p className="text-sm font-semibold text-[#1A2E22]">Let&apos;s add your first medication</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said medications were your biggest concern. Add them here so nothing gets missed — refills, doses,
              and interactions all tracked in one place.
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

        {medError && (
          <p className="mt-6 rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
            We could not load medications. Please try again.
          </p>
        )}

        {!medError && !hasAny && (
          <EmptyMedications
            profileId={profileId}
            isSelf={Boolean((profile as { is_self?: boolean | null }).is_self)}
            firstName={firstName}
          />
        )}

        {!medError && hasAny && (
          <div className="mt-8 space-y-4">
            {activeMeds.length === 0 ? (
              <p className="rounded-2xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#5C6D5F]">
                No active medications. See inactive below or add a new one.
              </p>
            ) : (
              activeMeds.map((med) => (
                <MedicationCard
                  key={med.id}
                  med={med}
                  now={now}
                  active
                  zipCode={zipCode}
                />
              ))
            )}

            {!medError && activeMeds.length >= 2 ? (
              <div className="bg-white rounded-2xl border border-[#E8E0D8] p-5 mt-6">
                <InteractionChecker
                  profileId={profileId}
                  medications={activeMeds.map((m) => ({
                    id: m.id,
                    name: m.name,
                    dosage: m.dosage ?? "",
                  }))}
                />
              </div>
            ) : null}

            {inactiveMeds.length > 0 && (
              <details className="group mt-8 rounded-2xl border border-[#E8E0D8] bg-white/90 p-1 shadow-sm open:pb-4">
                <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-semibold text-[#8A9A8D] transition-colors hover:bg-[#F3EEE8] [&::-webkit-details-marker]:hidden">
                  <span className="inline-flex w-full items-center justify-between gap-2">
                    <span>
                      Inactive / discontinued{" "}
                      <span className="font-normal text-[#5C6D5F]">({inactiveMeds.length})</span>
                    </span>
                    <span className="text-[#8A9A8D] transition-transform group-open:rotate-180" aria-hidden>
                      ▼
                    </span>
                  </span>
                </summary>
                <div className="space-y-3 border-t border-[#E8E0D8] px-3 pt-4 opacity-90">
                  {inactiveMeds.map((med) => (
                    <MedicationCard
                      key={med.id}
                      med={med}
                      now={now}
                      active={false}
                      zipCode={zipCode}
                    />
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
