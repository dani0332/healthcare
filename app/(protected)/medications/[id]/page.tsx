import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import {
  MedicationActionToast,
  type MedicationToastAction,
} from "@/components/medications/medication-action-toast";
import { MedicationDetailActions } from "@/components/medications/medication-detail-actions";
import { InteractionChecker } from "@/components/medications/interaction-checker";
import { DoseTracker } from "@/components/medications/dose-tracker";
import { RefillTracker } from "@/components/medications/refill-tracker";
import { createClient } from "@/lib/supabase/server";
import { parseLocalDate, startOfDay } from "@/lib/parse-local-date";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type MedicationRow = {
  id: string;
  profile_id: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  pharmacy: string | null;
  refill_date: string | null;
  refills_remaining: number | null;
  uses: string | null;
  side_effects: string | null;
  is_active: boolean | null;
  photo_url?: string | null;
  generic_name?: string | null;
};

type NoteRow = {
  id: string;
  content: string;
  created_at: string;
  created_by: string | null;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function daysUntil(value: string | null) {
  if (!value?.trim()) return null;
  const d = parseLocalDate(value.trim());
  if (Number.isNaN(d.getTime())) return null;
  const diffMs = startOfDay(d).getTime() - startOfDay(new Date()).getTime();
  return Math.floor(diffMs / 86400000);
}

function refillBadge(days: number | null) {
  if (days == null) {
    return <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-1 text-xs font-semibold text-[#8A9A8D]">No refill date</span>;
  }
  if (days < 0) {
    return <span className="rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-3 py-1 text-xs font-semibold text-[#9b4336]">Overdue</span>;
  }
  if (days <= 7) {
    return <span className="rounded-full border border-[#F2A97E]/40 bg-[#FDF0E8] px-3 py-1 text-xs font-semibold text-[#8b4a24]">Due in {days} days</span>;
  }
  return <span className="rounded-full border border-[#7BAE8A]/45 bg-[#EBF4EE] px-3 py-1 text-xs font-semibold text-[#2d5c3d]">Refill in {days} days</span>;
}

function relativeTime(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${Math.max(mins, 1)} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days} days ago`;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function toTitleCase(str: string): string {
  return str
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function stripFdaSectionNumber(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .trim()
    .replace(/^\d+\s+[A-Z][A-Z\s&,/-]+(?=\s+[A-Z][a-z]|\s+[a-z])/g, "")
    .replace(/^\d+\s+/g, "")
    .replace(/\(\s*\d+(\.\d+)?\s*\)/g, ".")
    .replace(/\d+\.\d+\s+[A-Z][a-z]+.*$/g, "")
    .replace(/\s+\./g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/\.\s*\./g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizeDosage(str: string | null | undefined): string {
  if (!str) return "";
  return str
    .trim()
    .replace(/\bMG\b/g, "mg")
    .replace(/\bML\b/g, "mL")
    .replace(/\bMCG\b/g, "mcg")
    .replace(/\bG\b/g, "g")
    .replace(/\bIU\b/g, "IU");
}

function refillsRemainingMeta(value: number | null): {
  text: string;
  className: string;
} {
  if (value == null) {
    return { text: "Not specified", className: "text-[#5C6D5F]" };
  }
  if (value === 0) {
    return {
      text: "✕ No refills remaining — contact prescriber",
      className: "text-[#A32D2D]",
    };
  }
  if (value === 1) {
    return {
      text: "⚠ 1 refill left — contact prescriber soon",
      className: "text-[#B06A2A]",
    };
  }
  return {
    text: `${value} refills left`,
    className: "text-[#3B6B4E]",
  };
}

export default async function MedicationDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const medicationId = id?.trim();
  if (!medicationId) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: medication, error: medError } = await supabase
    .from("medications")
    .select("*")
    .eq("id", medicationId)
    .single();

  if (medError || !medication) notFound();
  const med = medication as MedicationRow;

  const { data: profile, error: profileError } = await supabase
    .from("care_profiles")
    .select("id, owner_id, full_name")
    .eq("id", med.profile_id)
    .single();

  if (profileError || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = (profile.full_name as string)?.trim() || "Care profile";
  const medName = toTitleCase(med.name?.trim() || "Medication");
  const genericName =
    med.generic_name?.trim() && med.generic_name.trim().toLowerCase() !== medName.toLowerCase()
      ? med.generic_name.trim()
      : null;
  const medDays = daysUntil(med.refill_date);
  const refillsMeta = refillsRemainingMeta(med.refills_remaining);

  const { data: matchingNotes } = await supabase
    .from("notes")
    .select("id, content, created_at, created_by")
    .eq("profile_id", med.profile_id)
    .ilike("content", `%${medName.replace(/[%_]/g, "")}%`)
    .order("created_at", { ascending: false })
    .limit(3);

  const { data: activeMedsForInteractions } = await supabase
    .from("medications")
    .select("id, name, dosage")
    .eq("profile_id", med.profile_id)
    .eq("is_active", true)
    .order("name", { ascending: true });

  const notes = (matchingNotes ?? []) as NoteRow[];
  const interactionMeds = (activeMedsForInteractions ?? []) as { id: string; name: string; dosage: string | null }[];
  const medActionParam = readParam(query.medAction);
  const medAction: MedicationToastAction | null =
    medActionParam === "updated" ||
    medActionParam === "refilled" ||
    medActionParam === "inactive" ||
    medActionParam === "active" ||
    medActionParam === "deleted"
      ? medActionParam
      : null;

  const bestTimeText = (() => {
    const text = `${med.frequency ?? ""} ${med.uses ?? ""} ${med.side_effects ?? ""}`.toLowerCase();
    if (text.includes("morning")) return "Morning";
    if (text.includes("evening")) return "Evening";
    if (text.includes("with food")) return "With food";
    return "As directed";
  })();

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      {medAction ? <MedicationActionToast action={medAction} /> : null}
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6">
        <nav className="text-sm text-[#8A9A8D]">
          <Link href="/dashboard" className="hover:text-[#45785A]">Dashboard</Link>
          <span className="px-2">→</span>
          <Link href={`/profile/${encodeURIComponent(med.profile_id)}`} className="hover:text-[#45785A]">{elderName}</Link>
          <span className="px-2">→</span>
          <Link href={`/medications?profileId=${encodeURIComponent(med.profile_id)}`} className="hover:text-[#45785A]">Medications</Link>
          <span className="px-2">→</span>
          <span className="text-[#1A2E22]">{medName}</span>
        </nav>

        <section className="mt-4 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-start">
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-4">
                <div className="h-[60px] w-[60px] rounded-[18px] bg-[#F2A97E]" aria-hidden />
                <div className="min-w-0 flex-1">
                  <h1 className="font-display text-3xl tracking-[-0.02em] text-[#1A2E22] sm:text-4xl">{medName}</h1>
                  {genericName ? (
                    <p className="mt-1 text-sm text-[#8A9A8D]">Generic name: {genericName}</p>
                  ) : (
                    <p className="mt-1 text-sm text-[#8A9A8D]">Generic information can be added in notes/uses.</p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <p className="font-display text-2xl text-[#1A2E22]">{normalizeDosage(med.dosage) || "Dosage not set"}</p>
                {med.frequency?.trim() ? (
                  <span className="rounded-full bg-[#F3EEE8] px-3 py-1 text-xs font-medium text-[#5C6D5F]">
                    {med.frequency.trim()}
                  </span>
                ) : null}
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${med.is_active === false ? "bg-[#eef0f2] text-[#66717d]" : "bg-[#F3EEE8] text-[#5C6D5F]"}`}>
                  {med.is_active === false ? "Discontinued" : "Active"}
                </span>
              </div>
            </div>

            <MedicationDetailActions medicationId={med.id} profileId={med.profile_id} isActive={med.is_active !== false} />
          </div>
        </section>

        <section className="mt-5 grid gap-4 md:grid-cols-2">
          <article className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8A9A8D]">Schedule & Dosage</p>
            <div className="mt-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FDF0E8] text-[#8b4a24]">◷</div>
            <dl className="mt-3 space-y-2 text-sm text-[#5C6D5F]">
              <div className="flex justify-between gap-2"><dt>Dosage</dt><dd className="font-medium text-[#1A2E22]">{normalizeDosage(med.dosage) || "Not set"}</dd></div>
              <div className="flex justify-between gap-2"><dt>Frequency</dt><dd className="font-medium text-[#1A2E22]">{med.frequency || "Not set"}</dd></div>
              <div className="flex justify-between gap-2"><dt>Best time</dt><dd className="font-medium text-[#1A2E22]">{bestTimeText}</dd></div>
            </dl>
          </article>

          <article className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8A9A8D]">Prescribing Information</p>
            <div className="mt-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#EBF4EE] text-[#2d5c3d]">✚</div>
            <dl className="mt-3 space-y-2 text-sm text-[#5C6D5F]">
              <div className="flex justify-between gap-2"><dt>Prescriber</dt><dd className="font-medium text-[#1A2E22]">{med.prescribing_doctor || "Not set"}</dd></div>
              <div className="flex justify-between gap-2"><dt>Pharmacy</dt><dd className="font-medium text-[#1A2E22]">{med.pharmacy || "Not set"}</dd></div>
              <div className="flex justify-between gap-2"><dt>Refills remaining</dt><dd className={`font-medium text-right ${refillsMeta.className}`}>{refillsMeta.text}</dd></div>
              <div className="flex items-center justify-between gap-2"><dt>Refill</dt><dd>{refillBadge(medDays)}</dd></div>
            </dl>
          </article>

          <article className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8A9A8D]">About This Medication</p>
            <div className="mt-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#EBF4EE] text-[#2d5c3d]">i</div>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              {stripFdaSectionNumber(med.uses) || "No usage information added"}
            </p>
          </article>

          <article className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
            <p className="text-xs uppercase tracking-[0.16em] text-[#8A9A8D]">Side Effects</p>
            <div className="mt-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#FEF7E8] text-[#9b6a18]">⚠</div>
            <div className="mt-3 border-l-4 border-[#E8B86D] pl-3">
              <p className="text-sm leading-relaxed text-[#5C6D5F]">
                {stripFdaSectionNumber(med.side_effects) || "No side effects recorded"}
              </p>
              <p className="mt-2 text-xs text-[#8A9A8D]">Contact your doctor if you experience severe side effects.</p>
            </div>
          </article>
        </section>

        {interactionMeds.length >= 2 ? (
          <InteractionChecker
            profileId={med.profile_id}
            medications={interactionMeds.map((m) => ({
              id: m.id,
              name: m.name,
              dosage: m.dosage ?? "",
            }))}
            onlyForMedicationId={med.id}
          />
        ) : null}

        <section className="mt-5 rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
          <h2 className="font-display text-xl text-[#1A2E22]">Medication Photo</h2>
          {med.photo_url?.trim() ? (
            <div className="mt-3">
              <Image
                src={med.photo_url.trim()}
                alt={`${medName} reference photo`}
                width={1200}
                height={800}
                unoptimized
                className="max-h-[300px] w-full rounded-xl border border-[#E8E0D8] object-cover"
              />
            </div>
          ) : (
            <div className="mt-3 rounded-xl border-2 border-dashed border-[#E8E0D8] p-6 text-center">
              <p className="text-sm text-[#8A9A8D]">No photo uploaded yet</p>
              <Link href={`/medications/${encodeURIComponent(med.id)}/edit`} className="mt-3 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]">Upload photo</Link>
            </div>
          )}
          <p className="mt-2 text-xs text-[#8A9A8D]">Reference photo for identification</p>
        </section>

        <div className="mt-5">
          <RefillTracker
            medicationId={med.id}
            refillDate={med.refill_date}
            daysToRefill={medDays}
            refillsRemaining={med.refills_remaining}
          />
        </div>

        <div className="mt-5">
          <DoseTracker
            medicationId={med.id}
            medicationName={medName}
            frequency={med.frequency ?? null}
          />
        </div>

        <section className="mt-5 rounded-2xl border border-[#E8E0D8] bg-[#FDF8F4] p-5 shadow-sm">
          <h2 className="font-display text-xl text-[#1A2E22]">Care Notes Mentioning This Medication</h2>
          {notes.length === 0 ? (
            <div className="mt-3 rounded-xl border border-[#E8E0D8] bg-white p-4">
              <p className="text-sm text-[#5C6D5F]">No care notes mention this medication yet.</p>
              <Link href={`/care-feed?profileId=${encodeURIComponent(med.profile_id)}`} className="mt-3 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]">Add a note</Link>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              {notes.map((note) => (
                <article key={note.id} className="rounded-xl border border-[#E8E0D8] bg-white p-4">
                  <p className="text-xs text-[#8A9A8D]">{note.created_by || "Care team"} · {relativeTime(note.created_at)}</p>
                  <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">{note.content}</p>
                </article>
              ))}
              <Link href={`/care-feed?profileId=${encodeURIComponent(med.profile_id)}`} className="inline-flex text-sm font-semibold text-[#45785A] hover:text-[#1A2E22]">View all notes</Link>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
