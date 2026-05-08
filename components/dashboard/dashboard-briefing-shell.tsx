"use client";

import { useMemo, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { EmptyNotes } from "@/components/empty-states/EmptyNotes";
import { ProfileSwitcherBar } from "@/components/dashboard/profile-switcher-bar";
import { BillAlerts } from "@/components/dashboard/BillAlerts";
import { isExpectedReading } from "@/lib/health/vitals-stats";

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

type Props = {
  isSelfProfile: boolean;
  caregiverName: string;
  caregiverInitials: string;
  profiles: AllProfileItem[];
  activeProfileId: string;
  overdueCount: number;
  dueSoonCount: number;
  medicationsDueToday: MedicationDueTodayItem[];
  takenMedicationIds: string[];
  medicationsDueTodayCount: number;
  hasOverdueMeds: boolean;
  appointmentToday: { title: string; time: string; provider: string | null; location: string | null } | null;
  nextAppointmentWithin7Days: { title: string; dateLabel: string } | null;
  unreadFeedCount: number;
  unreadFeedPostedBy: string | null;
  latestBP: { systolic: number; diastolic: number; recordedAt: string | null; notes: string | null } | null;
  latestBS: { value: number; unit: string; recordedAt: string | null; notes: string | null } | null;
  vitalsRecent: boolean;
  adherencePercent: number | null;
  activeMedicationCount: number;
  upcomingAppointments30Days: number;
  activeCircleMemberCount: number;
  recentCareFeedNotes: Array<{
    id: string;
    authorName: string;
    authorRole: string | null;
    content: string;
    createdAt: string;
    replyCount: number;
    isUnread: boolean;
  }>;
  bpTrend: number[];
  bsTrend: number[];
  checklistSlot?: ReactNode;
};

function formatRecordedAt(iso: string | null) {
  if (!iso) return "Unknown";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatRelativeShort(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const diffMs = Date.now() - date.getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  if (parts[0]) return parts[0].slice(0, 2).toUpperCase();
  return "CT";
}

function noteAvatarClass(index: number) {
  if (index % 3 === 0) return "bg-[#EBF4EE] text-[#3B6B4E]";
  if (index % 3 === 1) return "bg-[#FDF3EC] text-[#B06A2A]";
  return "bg-[#EBF1FB] text-[#1A5FA0]";
}

function statusFromBP(systolic: number, notes?: string | null) {
  if (isExpectedReading(notes)) {
    return { label: "Within expected range", chip: "bg-[#EBF4EE] text-[#3B6B4E]", stroke: "#7BAE8A" };
  }
  if (systolic < 120) return { label: "Normal", chip: "bg-[#EBF4EE] text-[#3B6B4E]", stroke: "#7BAE8A" };
  if (systolic < 140) return { label: "Elevated", chip: "bg-[#FDF3EC] text-[#B06A2A]", stroke: "#F2A97E" };
  return { label: "High", chip: "bg-[#FCEBEB] text-[#A32D2D]", stroke: "#F2A97E" };
}

function statusFromBS(value: number, notes?: string | null) {
  if (isExpectedReading(notes)) {
    return { label: "Within expected range", chip: "bg-[#EBF4EE] text-[#3B6B4E]", stroke: "#7BAE8A" };
  }
  if (value < 100) return { label: "Normal", chip: "bg-[#EBF4EE] text-[#3B6B4E]", stroke: "#7BAE8A" };
  if (value < 126) return { label: "Elevated", chip: "bg-[#FDF3EC] text-[#B06A2A]", stroke: "#F2A97E" };
  return { label: "High", chip: "bg-[#FCEBEB] text-[#A32D2D]", stroke: "#F2A97E" };
}

function sparkPath(values: number[]) {
  const points = values.length > 1 ? values : [12, 15, 11, 14, 10, 13, 12];
  const width = 112;
  const height = 20;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = Math.max(1, max - min);
  return points
    .map((v, i) => {
      const x = (i / (points.length - 1)) * width;
      const y = height - ((v - min) / span) * (height - 2) - 1;
      return `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(" ");
}

function isMultiDose(frequency: string | null | undefined): boolean {
  if (!frequency) return false;
  const f = frequency.toLowerCase();
  return (
    f.includes("twice") ||
    f.includes("2x") ||
    f.includes("three") ||
    f.includes("3x") ||
    f.includes("four") ||
    f.includes("4x") ||
    f.includes("bid") ||
    f.includes("tid") ||
    f.includes("qid")
  );
}

function MedicationPill({ med, initialTaken }: { med: MedicationDueTodayItem; initialTaken: boolean }) {
  const [taken, setTaken] = useState(initialTaken);
  const [isPending, startTransition] = useTransition();
  const [showTooltip, setShowTooltip] = useState(false);

  function handleTap(e: React.MouseEvent) {
    e.stopPropagation();
    if (taken || isPending) return;
    const scheduledDate = new Date().toISOString().slice(0, 10);
    setTaken(true);
    setShowTooltip(true);
    setTimeout(() => setShowTooltip(false), 2000);

    startTransition(async () => {
      try {
        const res = await fetch("/api/log-dose", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            medicationId: med.id,
            profileId: med.profileId,
            scheduledDate,
          }),
        });
        if (!res.ok) {
          setTaken(false);
        }
      } catch {
        setTaken(false);
      }
    });
  }

  return (
    <div className="relative inline-flex">
      <button
        type="button"
        onClick={handleTap}
        disabled={isPending}
        aria-label={taken ? `${med.name} marked as taken` : `Mark ${med.name} as taken`}
        aria-pressed={taken}
        className={[
          "rounded-full px-[9px] py-[3px] text-[10px] font-medium transition-colors duration-300",
          taken
            ? "bg-[#EBF4EE] text-[#3B6B4E] cursor-default"
            : "bg-[#FCEBEB] text-[#A32D2D] cursor-pointer hover:bg-[#f9d8d8]",
          isPending ? "opacity-60" : "opacity-100",
        ].join(" ")}
      >
        {taken ? "✓ " : ""}
        {med.name}
        {isMultiDose(med.frequency) ? " · multi-dose" : ""}
        {med.scheduledTime ? ` · ${med.scheduledTime}` : ""}
        {med.refillsRemaining != null && med.refillsRemaining <= 1 ? " ⚠" : ""}
      </button>
      {showTooltip && (
        <span
          className="pointer-events-none absolute -top-7 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#1A2E22] px-2 py-1 text-[10px] text-white opacity-100 transition-opacity duration-500"
          aria-hidden
        >
          ✓ Logged
        </span>
      )}
    </div>
  );
}

export function DashboardBriefingShell(props: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [activeProfileId, setActiveProfileId] = useState(props.activeProfileId);
  const now = new Date();
  const hour = now.getHours();
  const greetingPrefix =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const greeting = `${greetingPrefix},\n${props.caregiverName.trim().split(/\s+/)[0] ?? props.caregiverName}.`;
  const dayDateLabel = `${now.toLocaleDateString(undefined, { weekday: "long" })} · ${now.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}`;

  const medicationsPills = props.medicationsDueToday;
  const moreMedsCount = 0;
  const appointmentBadge = useMemo(() => {
    if (!props.appointmentToday) return null;
    const date = new Date(`${new Date().toDateString()} ${props.appointmentToday.time}`);
    if (Number.isNaN(date.getTime())) return null;
    const diffMins = Math.round((date.getTime() - Date.now()) / 60000);
    if (diffMins <= 60) return { label: diffMins > 0 ? `In ${diffMins} min` : "Now", urgent: true };
    const hours = Math.round(diffMins / 60);
    return { label: `In ${hours} hour${hours === 1 ? "" : "s"}`, urgent: false };
  }, [props.appointmentToday]);

  function handleProfileSwitch(profileId: string) {
    setActiveProfileId(profileId);
    const next = new URLSearchParams(searchParams?.toString() ?? "");
    next.set("profileId", profileId);
    router.push(`${pathname}?${next.toString()}`);
  }

  const vitalsSummary = [
    props.latestBP ? `BP ${props.latestBP.systolic}/${props.latestBP.diastolic}` : null,
    props.latestBS ? `Blood sugar ${props.latestBS.value} ${props.latestBS.unit}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const medicationAdherence = props.adherencePercent ?? 0;
  const appointmentBarWidth = Math.min(100, (props.upcomingAppointments30Days / 8) * 100);
  const bpStatus = props.latestBP ? statusFromBP(props.latestBP.systolic, props.latestBP.notes) : null;
  const bsStatus = props.latestBS ? statusFromBS(props.latestBS.value, props.latestBS.notes) : null;
  const adherenceDays = Math.min(7, Math.max(0, Math.round(((props.adherencePercent ?? 0) / 100) * 7)));
  const missedDays = Math.max(0, 7 - adherenceDays);

  return (
    <>
      <BillAlerts
        overdueCount={props.overdueCount}
        dueSoonCount={props.dueSoonCount}
      />
      <div className="overflow-hidden rounded-2xl bg-[#1A2E22]">
        <section className="flex items-end justify-between px-6 pb-5 pt-5">
          <div>
            <p className="mb-[7px] text-[10px] uppercase tracking-[0.07em] text-white/32">{dayDateLabel}</p>
            <h2 className="font-display whitespace-pre-line text-[22px] font-medium leading-[1.15] tracking-[-0.4px] text-white">
              {greeting}
            </h2>
            <div className="mt-[10px] flex items-center gap-[10px]">
              <span className="text-[11px] text-white/35">HIPAA secure · Encrypted</span>
              {!props.isSelfProfile ? (
                <>
                  <span className="h-[3px] w-[3px] rounded-full bg-white/20" aria-hidden />
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-white/35">
                    <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-[#4A7A5C] text-[9px] text-white">
                      {props.caregiverInitials}
                    </span>
                    Managed by {props.caregiverName}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <ProfileSwitcherBar profiles={props.profiles} activeProfileId={activeProfileId} onSwitch={handleProfileSwitch} />

        <section className="overflow-hidden rounded-b-2xl border border-t-0 border-[#E2DAD2] bg-white">
          <div className="flex cursor-pointer items-start gap-[14px] border-b border-[#F0EAE4] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
            <Link href="/medications" className="flex cursor-pointer items-start gap-[14px] px-[18px] pt-[13px] pb-[6px] transition-colors hover:bg-[#F8F4EF]">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#EBF4EE]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#4A7A5C" strokeWidth="1.9" aria-hidden>
                  <rect x="3" y="8" width="18" height="8" rx="4" />
                  <path d="M8 8l8 8" />
                </svg>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[#1A2E22]">
                  {props.medicationsDueTodayCount > 0
                    ? `${props.medicationsDueTodayCount} medication${props.medicationsDueTodayCount === 1 ? "" : "s"} due today`
                    : "No medications due today"}
                </p>
                <p
                  className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] ${
                    props.hasOverdueMeds ? "bg-[#FCEBEB] text-[#A32D2D]" : "bg-[#EBF4EE] text-[#3B6B4E]"
                  }`}
                >
                  {props.hasOverdueMeds ? "Overdue" : "On schedule"}
                </p>
              </div>
            </Link>
            {medicationsPills.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {medicationsPills.map((m) => (
                    <MedicationPill
                      key={m.id}
                      med={m}
                      initialTaken={props.takenMedicationIds.includes(m.id)}
                    />
                ))}
              </div>
            ) : null}
          </div>

        <Link href="/appointments" className="flex cursor-pointer items-start gap-[14px] border-b border-[#F0EAE4] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#FDF3EC]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C47A3A" strokeWidth="1.9" aria-hidden>
              <rect x="4" y="5" width="16" height="15" rx="2" />
              <path d="M8 3v4M16 3v4M4 11h16" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            {props.appointmentToday ? (
              <>
                <p className="text-sm text-[#1A2E22]">{props.appointmentToday.title} · today at {props.appointmentToday.time}</p>
                {appointmentBadge ? (
                  <p className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] ${appointmentBadge.urgent ? "bg-[#FCEBEB] text-[#A32D2D]" : "bg-[#FDF3EC] text-[#C47A3A]"}`}>
                    {appointmentBadge.label}
                  </p>
                ) : null}
                <p className="mt-1 text-sm text-[#5C6D5F]">
                  {[props.appointmentToday.provider, props.appointmentToday.location].filter(Boolean).join(" · ")}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-[#1A2E22]">No appointments today</p>
                <p className="mt-1 inline-flex rounded-full bg-[#F3EEE8] px-2 py-0.5 text-[10px] text-[#5C6D5F]">Clear</p>
                {props.nextAppointmentWithin7Days ? (
                  <p className="mt-1 text-sm text-[#5C6D5F]">
                    Next: {props.nextAppointmentWithin7Days.title} · {props.nextAppointmentWithin7Days.dateLabel}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </Link>

        <Link href="/care-feed" className="flex cursor-pointer items-start gap-[14px] border-b border-[#F0EAE4] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#EBF1FB]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563A0" strokeWidth="1.9" aria-hidden>
              <path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-4 3v-3H7a3 3 0 0 1-3-3V7Z" />
              <circle cx="10" cy="10.5" r="1" fill="#2563A0" />
              <circle cx="14" cy="10.5" r="1" fill="#2563A0" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            {props.unreadFeedCount > 0 ? (
              <>
                <p className="text-sm text-[#1A2E22]">
                  {props.unreadFeedCount} new Care Feed update{props.unreadFeedCount === 1 ? "" : "s"} since your last visit
                </p>
                <p className="mt-1 inline-flex rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[10px] text-[#3B6B4E]">New</p>
                {props.unreadFeedPostedBy ? (
                  <p className="mt-1 text-sm text-[#5C6D5F]">Latest post by {props.unreadFeedPostedBy}</p>
                ) : null}
              </>
            ) : (
              <>
                <p className="text-sm text-[#1A2E22]">Care Feed is up to date</p>
                <p className="mt-1 inline-flex rounded-full bg-[#F3EEE8] px-2 py-0.5 text-[10px] text-[#5C6D5F]">Up to date</p>
              </>
            )}
          </div>
        </Link>

        <Link href="/vitals" className="flex cursor-pointer items-start gap-[14px] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
          <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#F3EEE8]">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#888780" strokeWidth="1.9" aria-hidden>
              <path d="M4 16l5-5 4 3 7-8" />
              <circle cx="4" cy="16" r="1" fill="#888780" />
              <circle cx="9" cy="11" r="1" fill="#888780" />
              <circle cx="13" cy="14" r="1" fill="#888780" />
              <circle cx="20" cy="6" r="1" fill="#888780" />
            </svg>
          </span>
          <div className="min-w-0 flex-1">
            {!props.vitalsRecent ? (
              <>
                <p className="text-sm text-[#1A2E22]">Vitals not logged in 3 days</p>
                <p className="mt-1 inline-flex rounded-full bg-[#F3EEE8] px-2 py-0.5 text-[10px] text-[#5C6D5F]">Gentle nudge</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">
                  Last reading {formatRecordedAt(props.latestBP?.recordedAt ?? props.latestBS?.recordedAt ?? null)}
                  {vitalsSummary ? ` · ${vitalsSummary}` : ""}
                </p>
              </>
            ) : (
              <>
                <p className="text-sm text-[#1A2E22]">Vitals are up to date</p>
                <p className="mt-1 inline-flex rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[10px] text-[#3B6B4E]">Up to date</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">{vitalsSummary || "Recent readings recorded"}</p>
              </>
            )}
          </div>
        </Link>
        </section>
      </div>

      <section className="mt-[14px] grid grid-cols-3 gap-[12px]">
        <Link href="/medications" className="block rounded-[14px] border border-[#E2DAD2] bg-white p-[15px_17px] cursor-pointer hover:shadow-sm transition-all hover:border-[#7BAE8A]">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-[#EBF4EE]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#4A7A5C" strokeWidth="1.9" aria-hidden>
                <rect x="3" y="8" width="18" height="8" rx="4" />
                <path d="M8 8l8 8" />
              </svg>
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] ${props.adherencePercent == null ? "bg-[#F3EEE8] text-[#9CA89E]" : "bg-[#EBF4EE] text-[#3B6B4E]"}`}>
              {props.adherencePercent == null ? "Tracking" : `${props.adherencePercent}% adherence`}
            </span>
          </div>
          <p className="mt-3 text-[24px] font-medium leading-none text-[#1A2E22]">{props.activeMedicationCount}</p>
          <p className="mt-1 text-[11px] text-[#5C6D5F]">Active medications</p>
          <div className="mt-3 h-[3px] rounded bg-[#E8E0D8]">
            <div className="h-[3px] rounded bg-[#7BAE8A]" style={{ width: `${Math.max(0, Math.min(100, medicationAdherence))}%` }} />
          </div>
        </Link>

        <Link href="/appointments" className="block rounded-[14px] border border-[#E2DAD2] bg-white p-[15px_17px] cursor-pointer hover:shadow-sm transition-all hover:border-[#F2A97E]">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-[#FDF3EC]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#C47A3A" strokeWidth="1.9" aria-hidden>
                <rect x="4" y="5" width="16" height="15" rx="2" />
                <path d="M8 3v4M16 3v4M4 11h16" />
              </svg>
            </span>
            <span className={`rounded-full px-2 py-0.5 text-[10px] ${props.appointmentToday ? "bg-[#FDF3EC] text-[#B06A2A]" : "bg-[#F3EEE8] text-[#9CA89E]"}`}>
              {props.appointmentToday ? "1 today" : "None today"}
            </span>
          </div>
          <p className="mt-3 text-[24px] font-medium leading-none text-[#1A2E22]">{props.upcomingAppointments30Days}</p>
          <p className="mt-1 text-[11px] text-[#5C6D5F]">Upcoming appointments</p>
          <div className="mt-3 h-[3px] rounded bg-[#E8E0D8]">
            <div className="h-[3px] rounded bg-[#F2A97E]" style={{ width: `${Math.max(6, appointmentBarWidth)}%` }} />
          </div>
        </Link>

        <Link href="/circle" className="block rounded-[14px] border border-[#E2DAD2] bg-white p-[15px_17px] cursor-pointer hover:shadow-sm transition-all hover:border-[#7BAE8A]">
          <div className="flex items-start justify-between gap-2">
            <span className="flex h-[34px] w-[34px] items-center justify-center rounded-[9px] bg-[#EBF1FB]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2563A0" strokeWidth="1.9" aria-hidden>
                <circle cx="8" cy="9" r="2.5" />
                <circle cx="16.5" cy="10.5" r="2" />
                <path d="M4 18c0-2.2 1.8-4 4-4h2c2.2 0 4 1.8 4 4M13.5 18c.2-1.7 1.6-3 3.3-3h.4c1.7 0 3.1 1.3 3.3 3" />
              </svg>
            </span>
            <span className="rounded-full bg-[#EBF1FB] px-2 py-0.5 text-[10px] text-[#1A5FA0]">All active</span>
          </div>
          <p className="mt-3 text-[24px] font-medium leading-none text-[#1A2E22]">{props.activeCircleMemberCount}</p>
          <p className="mt-1 text-[11px] text-[#5C6D5F]">Care circle members</p>
          <div className="mt-3 h-[3px] rounded bg-[#E8E0D8]">
            <div className="h-[3px] w-full rounded bg-[#7BAE8A]" />
          </div>
        </Link>
      </section>

      {props.checklistSlot ? <div className="mt-[14px]">{props.checklistSlot}</div> : null}

      <section className="mt-[14px] grid gap-[14px] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <article className="overflow-hidden rounded-[14px] border border-[#E2DAD2] bg-white">
          <header className="flex items-center justify-between px-[16px] py-[12px]">
            <h3 className="text-sm font-medium text-[#1A2E22]">Care Feed</h3>
            <Link href="/care-feed" className="text-[11px] text-[#4A7A5C] hover:underline">
              View all →
            </Link>
          </header>
          {props.recentCareFeedNotes.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyNotes />
            </div>
          ) : (
            <ul>
              {props.recentCareFeedNotes.slice(0, 3).map((note, idx) => (
                <li key={note.id} className="flex gap-[10px] border-b border-[#F0EAE4] px-[16px] py-[10px] last:border-b-0">
                  <span className={`mt-[5px] h-[6px] w-[6px] shrink-0 rounded-full ${note.isUnread ? "bg-[#7BAE8A]" : "bg-transparent"}`} />
                  <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${noteAvatarClass(idx)}`}>
                    {initials(note.authorName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] font-medium text-[#1A2E22]">{note.authorName}</p>
                      {note.authorRole ? (
                        <span className="rounded-[5px] bg-[#F3EEE8] px-[5px] text-[9px] text-[#9CA89E]">{note.authorRole}</span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5C6D5F]">{note.content}</p>
                    <p className="mt-0.5 text-[10px] text-[#B0BAB4]">
                      {formatRelativeShort(note.createdAt)}
                      {note.replyCount > 0 ? ` · ${note.replyCount} repl${note.replyCount === 1 ? "y" : "ies"}` : ""}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-[14px] border border-[#E2DAD2] bg-white p-[14px]">
          <header className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[#1A2E22]">Vitals overview</h3>
            <Link href="/vitals" className="text-[11px] text-[#4A7A5C] hover:underline">
              Log →
            </Link>
          </header>

          <div className="mt-3 space-y-3">
            <Link href="/vitals" className="block hover:opacity-80 transition-opacity">
              <div className="rounded-[10px] border border-[#F0EAE4] p-3">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1A2E22]">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#B06A2A" strokeWidth="1.8" aria-hidden>
                    <path d="M12 21s-7-4.35-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.65-7 10-7 10Z" />
                  </svg>
                  Blood pressure
                </p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] ${bpStatus?.chip ?? "bg-[#F3EEE8] text-[#9CA89E]"}`}>
                  {bpStatus?.label ?? "Tracking"}
                </span>
              </div>
              <p className="mt-2 text-[17px] font-medium leading-none text-[#1A2E22]">
                {props.latestBP ? `${props.latestBP.systolic}/${props.latestBP.diastolic}` : "—"}
                <span className="ml-1 text-[11px] font-normal text-[#B0BAB4]">mmHg</span>
              </p>
              <p className="mt-1 text-[10px] text-[#B0BAB4]">
                {props.latestBP ? `${formatRecordedAt(props.latestBP.recordedAt)} · ${props.bpTrend.length || 1} readings` : "No readings yet"}
              </p>
              <svg viewBox="0 0 112 20" className="mt-2 h-[20px] w-[112px]" fill="none">
                <path d={sparkPath(props.bpTrend)} stroke={bpStatus?.stroke ?? "#7BAE8A"} strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              </div>
            </Link>

            <Link href="/vitals" className="block hover:opacity-80 transition-opacity">
              <div className="rounded-[10px] border border-[#F0EAE4] p-3">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1A2E22]">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#2563A0" strokeWidth="1.8" aria-hidden>
                    <circle cx="12" cy="12" r="8" />
                    <path d="M12 8v5l3 2" />
                  </svg>
                  Blood sugar
                </p>
                <span className={`rounded-full px-2 py-0.5 text-[10px] ${bsStatus?.chip ?? "bg-[#F3EEE8] text-[#9CA89E]"}`}>
                  {bsStatus?.label ?? "Tracking"}
                </span>
              </div>
              <p className="mt-2 text-[17px] font-medium leading-none text-[#1A2E22]">
                {props.latestBS ? `${props.latestBS.value}` : "—"}
                <span className="ml-1 text-[11px] font-normal text-[#B0BAB4]">mg/dL</span>
              </p>
              <p className="mt-1 text-[10px] text-[#B0BAB4]">
                {props.latestBS ? `${formatRecordedAt(props.latestBS.recordedAt)} · ${props.bsTrend.length || 1} readings` : "No readings yet"}
              </p>
              <svg viewBox="0 0 112 20" className="mt-2 h-[20px] w-[112px]" fill="none">
                <path d={sparkPath(props.bsTrend)} stroke={bsStatus?.stroke ?? "#7BAE8A"} strokeWidth="1.8" strokeLinecap="round" />
              </svg>
              </div>
            </Link>

            <Link href="/medications" className="block hover:opacity-80 transition-opacity">
              <div className="rounded-[10px] border border-[#F0EAE4] p-3">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1A2E22]">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#888780" strokeWidth="1.8" aria-hidden>
                    <path d="M4 16l5-5 4 3 7-8" />
                  </svg>
                  Med adherence
                </p>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] ${
                    props.adherencePercent == null
                      ? "bg-[#F3EEE8] text-[#9CA89E]"
                      : "bg-[#EBF4EE] text-[#3B6B4E]"
                  }`}
                >
                  {props.adherencePercent == null ? "No data" : `${props.adherencePercent}%`}
                </span>
              </div>
              <div className="mt-2 h-[5px] rounded bg-[#EBF4EE]">
                <div className="h-[5px] rounded bg-[#7BAE8A]" style={{ width: `${Math.max(0, Math.min(100, props.adherencePercent ?? 0))}%` }} />
              </div>
              <p className="mt-1 text-[10px] text-[#B0BAB4]">
                {props.adherencePercent == null
                  ? "No doses logged in the last 7 days"
                  : `${adherenceDays} of 7 days · ${
                      missedDays === 0 ? "no missed doses" : `${missedDays} day${missedDays === 1 ? "" : "s"} missed`
                    }`}
              </p>
              </div>
            </Link>
          </div>
        </article>
      </section>
    </>
  );
}
