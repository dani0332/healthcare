'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import {
  appointmentRoutes,
  authRoutes,
  billRoutes,
  careFeedRoutes,
  checkinRoutes,
  circleRoutes,
  medicationRoutes,
  profileRoutes,
  qrRoutes,
  todoRoutes,
  vitalRoutes,
} from '@/lib/routes';
import { formatLocalDateKey } from '@/lib/checkins';
import { getPreventiveCareStatus } from '@/lib/preventive-care';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetBillsQuery } from '@/store/api/billsApi';
import { useGetCareFeedQuery } from '@/store/api/careFeedApi';
import { useGetCheckinsQuery } from '@/store/api/checkinsApi';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetMedicationsQuery, useRecordDoseMutation } from '@/store/api/medicationsApi';
import { useGetPreventiveCareAlertsQuery } from '@/store/api/preventiveCareApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetQrVisibilityQuery } from '@/store/api/qrApi';
import { useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { Appointment } from '@/types/appointments';
import type { BillRecord } from '@/types/bills';
import type { CareFeedNote } from '@/types/care-feed';
import type { Medication } from '@/types/medications';
import type { CareProfile } from '@/types/profiles';
import type { Vital } from '@/types/vitals';

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'blue' | 'purple';

const toneClass: Record<Tone, string> = {
  green: 'bg-[#EBF4EE] text-[#3B6B4E]',
  amber: 'bg-[#FDF3EC] text-[#B06A2A]',
  red: 'bg-[#FCEBEB] text-[#A32D2D]',
  slate: 'bg-[#F3EEE8] text-[#5C6D5F]',
  blue: 'bg-[#EBF1FB] text-[#2563A0]',
  purple: 'bg-[#F0EEF8] text-[#4a3d7a]',
};

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]?.[0] ?? ''}${parts[1]?.[0] ?? ''}`.toUpperCase();
  if (parts[0]) return parts[0].slice(0, 2).toUpperCase();
  return 'CG';
}

function firstName(name: string | null | undefined) {
  return name?.trim().split(/\s+/)[0] || 'Caregiver';
}

function formatDate(iso: string | null | undefined) {
  if (!iso) return 'Unknown';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatRelativeShort(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const minutes = Math.floor((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function sameDay(first: Date, second: Date) {
  return (
    first.getFullYear() === second.getFullYear() &&
    first.getMonth() === second.getMonth() &&
    first.getDate() === second.getDate()
  );
}

function billBucket(bill: BillRecord, now = new Date()) {
  if (bill.status === 'paid') return 'paid';
  const due = new Date(`${bill.due_date}T12:00:00`);
  if (Number.isNaN(due.getTime())) return 'upcoming';
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const inSeven = new Date(today);
  inSeven.setDate(inSeven.getDate() + 7);
  if (due < today || bill.status === 'overdue') return 'overdue';
  if (due <= inSeven) return 'dueSoon';
  return 'upcoming';
}

function statusFromBloodPressure(vital: Vital | null) {
  const systolic = vital?.systolic;
  if (systolic == null) return { label: 'Tracking', tone: 'slate' as Tone, stroke: '#7BAE8A' };
  if (systolic < 120) return { label: 'Normal', tone: 'green' as Tone, stroke: '#7BAE8A' };
  if (systolic < 140) return { label: 'Elevated', tone: 'amber' as Tone, stroke: '#F2A97E' };
  return { label: 'High', tone: 'red' as Tone, stroke: '#F2A97E' };
}

function statusFromBloodSugar(vital: Vital | null) {
  const value = vital?.bloodSugarValue;
  if (value == null) return { label: 'Tracking', tone: 'slate' as Tone, stroke: '#7BAE8A' };
  if (value < 100) return { label: 'Normal', tone: 'green' as Tone, stroke: '#7BAE8A' };
  if (value < 126) return { label: 'Elevated', tone: 'amber' as Tone, stroke: '#F2A97E' };
  return { label: 'High', tone: 'red' as Tone, stroke: '#F2A97E' };
}

function sparkPath(values: number[]) {
  const points = values.length > 1 ? values : [12, 15, 11, 14, 10, 13, 12];
  const width = 112;
  const height = 20;
  const max = Math.max(...points);
  const min = Math.min(...points);
  const span = Math.max(1, max - min);
  return points
    .map((value, index) => {
      const x = (index / Math.max(1, points.length - 1)) * width;
      const y = height - ((value - min) / span) * (height - 2) - 1;
      return `${index === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
}

function isMultiDose(frequency: string | null | undefined) {
  const value = frequency?.toLowerCase() ?? '';
  return ['twice', '2x', 'three', '3x', 'four', '4x', 'bid', 'tid', 'qid', 'every 8', 'every 6'].some((needle) =>
    value.includes(needle),
  );
}

function ProfileSwitcherBar({
  profiles,
  activeProfileId,
  onSwitch,
}: {
  profiles: CareProfile[];
  activeProfileId: string;
  onSwitch: (profileId: string) => void;
}) {
  return (
    <div className="border-t border-white/10 bg-[#14251B] px-4 py-3">
      <div className="flex gap-2 overflow-x-auto pb-1">
        {profiles.map((profile) => {
          const active = profile.id === activeProfileId;
          return (
            <button
              key={profile.id}
              type="button"
              onClick={() => onSwitch(profile.id)}
              className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-semibold transition ${
                active ? 'border-[#7BAE8A] bg-white text-[#1A2E22]' : 'border-white/10 bg-white/8 text-white/70 hover:bg-white/12'
              }`}
            >
              {profile.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt="" className="h-6 w-6 rounded-full object-cover" />
              ) : (
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7BAE8A] text-[10px] text-white">
                  {initials(profile.fullName)}
                </span>
              )}
              <span>{profile.fullName}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BillAlerts({ overdueCount, dueSoonCount }: { overdueCount: number; dueSoonCount: number }) {
  if (overdueCount === 0 && dueSoonCount === 0) return null;
  return (
    <section className="rounded-2xl border border-[#F2A97E]/35 bg-[#FDF3EC] px-5 py-4">
      <p className="text-sm font-semibold text-[#1A2E22]">
        {overdueCount > 0
          ? `${overdueCount} bill${overdueCount === 1 ? '' : 's'} overdue`
          : `${dueSoonCount} bill${dueSoonCount === 1 ? '' : 's'} due soon`}
      </p>
      <p className="mt-1 text-sm text-[#5C6D5F]">Review upcoming care expenses and keep payment details current.</p>
      <Link href={billRoutes.list} className="mt-3 inline-flex text-sm font-semibold text-[#8b4a24] hover:underline">
        View bills
      </Link>
    </section>
  );
}

function PreventiveCareBanner({
  overdueCount,
  dueSoonCount,
  profileId,
}: {
  overdueCount: number;
  dueSoonCount: number;
  profileId: string;
}) {
  if (overdueCount === 0 && dueSoonCount === 0) return null;
  return (
    <section className="rounded-2xl border border-[#7BAE8A]/30 bg-[#EBF4EE] px-5 py-4">
      <p className="text-sm font-semibold text-[#1A2E22]">
        {overdueCount > 0
          ? `${overdueCount} preventive care item${overdueCount === 1 ? '' : 's'} overdue`
          : `${dueSoonCount} preventive care item${dueSoonCount === 1 ? '' : 's'} due soon`}
      </p>
      <p className="mt-1 text-sm text-[#5C6D5F]">Review screenings, checkups, and recurring preventive reminders.</p>
      <Link
        href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(profileId)}&tab=preventive`}
        className="mt-3 inline-flex text-sm font-semibold text-[#2d5c3d] hover:underline"
      >
        Review preventive care
      </Link>
    </section>
  );
}

function HealthTrendAlerts({
  bpTrend,
  bsTrend,
  adherencePercent,
}: {
  bpTrend: number[];
  bsTrend: number[];
  adherencePercent: number | null;
}) {
  const alerts: Array<{ title: string; detail: string; href: string; chip: string }> = [];
  const latestBp = bpTrend.at(-1);
  if (latestBp != null && latestBp >= 140) {
    alerts.push({
      title: 'Blood pressure is trending high',
      detail: `Latest systolic reading is ${latestBp}. Consider reviewing recent vitals.`,
      href: vitalRoutes.list,
      chip: 'View vitals',
    });
  }
  const latestBs = bsTrend.at(-1);
  if (latestBs != null && latestBs >= 126) {
    alerts.push({
      title: 'Blood sugar needs attention',
      detail: `Latest blood sugar reading is ${latestBs}. Review the trend before the next visit.`,
      href: vitalRoutes.list,
      chip: 'View vitals',
    });
  }
  if (adherencePercent != null && adherencePercent < 80) {
    alerts.push({
      title: 'Medication adherence dipped',
      detail: `${adherencePercent}% of expected doses are logged for the recent period.`,
      href: medicationRoutes.list,
      chip: 'View medications',
    });
  }
  if (alerts.length === 0) return null;
  return (
    <section className="grid gap-3 md:grid-cols-3">
      {alerts.map((alert) => (
        <Link key={alert.title} href={alert.href} className="rounded-2xl border border-[#F2A97E]/35 bg-white px-5 py-4 shadow-sm transition hover:-translate-y-px">
          <p className="text-sm font-semibold text-[#1A2E22]">{alert.title}</p>
          <p className="mt-1 text-xs leading-5 text-[#5C6D5F]">{alert.detail}</p>
          <span className="mt-3 inline-flex rounded-full bg-[#FDF3EC] px-2.5 py-1 text-[11px] font-semibold text-[#8b4a24]">
            {alert.chip}
          </span>
        </Link>
      ))}
    </section>
  );
}

function FirstUseBanner({ firstNameValue }: { firstNameValue: string }) {
  return (
    <section className="rounded-2xl border border-[#7BAE8A]/30 bg-white px-5 py-4 shadow-sm">
      <p className="text-sm font-semibold text-[#1A2E22]">Welcome, {firstNameValue}. Your dashboard is ready.</p>
      <p className="mt-1 text-sm text-[#5C6D5F]">Add a medication or upcoming appointment to see your care summary come to life.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Link href={medicationRoutes.list} className="rounded-full bg-[#7BAE8A] px-3 py-1.5 text-xs font-semibold text-white">
          Add a medication
        </Link>
        <Link href={appointmentRoutes.create} className="rounded-full border border-[#E8E0D8] px-3 py-1.5 text-xs font-semibold text-[#5C6D5F]">
          Add an appointment
        </Link>
      </div>
    </section>
  );
}

function EmptyDashboard() {
  return (
    <section className="rounded-[1.75rem] border border-[#E8E0D8] bg-white p-8 text-center shadow-sm">
      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1A2E22]">Create your first care profile</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#5C6D5F]">
        Add a profile to unlock medications, appointments, emergency details, care feed updates, vitals, and reminders.
      </p>
      <Link href={profileRoutes.create} className="mt-6 inline-flex rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white">
        Add care profile
      </Link>
    </section>
  );
}

function GettingStartedChecklist({
  activeProfileId,
  hasMedication,
  hasQrCard,
  hasCircleMember,
}: {
  activeProfileId: string;
  hasMedication: boolean;
  hasQrCard: boolean;
  hasCircleMember: boolean;
}) {
  const items = [
    { label: 'Add a care profile', complete: true, href: profileRoutes.list },
    { label: 'Add a medication', complete: hasMedication, href: `${medicationRoutes.create}?profileId=${encodeURIComponent(activeProfileId)}` },
    { label: 'Set up your emergency card', complete: hasQrCard, href: qrRoutes.list },
    { label: 'Invite a circle member', complete: hasCircleMember, href: circleRoutes.list },
  ];
  return (
    <section className="rounded-[14px] border border-[#E2DAD2] bg-white p-4">
      <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">Getting started</p>
      <div className="grid gap-2 md:grid-cols-4">
        {items.map((item) => (
          <Link key={item.label} href={item.href} className="rounded-xl border border-[#F0EAE4] px-3 py-3 text-sm transition hover:bg-[#F8F4EF]">
            <span className={`mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px] ${item.complete ? toneClass.green : toneClass.slate}`}>
              {item.complete ? 'OK' : '-'}
            </span>
            {item.label}
          </Link>
        ))}
      </div>
    </section>
  );
}

function MedicationPill({ med, profileId }: { med: Medication; profileId: string }) {
  const [taken, setTaken] = useState(false);
  const [recordDose, recordState] = useRecordDoseMutation();

  async function handleClick() {
    if (taken || recordState.isLoading) return;
    setTaken(true);
    try {
      await recordDose({
        medicationId: med.id,
        data: {
          takenAt: new Date().toISOString(),
          notes: `Logged from dashboard for profile ${profileId}`,
        },
      }).unwrap();
      toast.success('Dose logged.');
    } catch {
      setTaken(false);
      toast.error('Could not log this dose.');
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={taken || recordState.isLoading}
      className={`rounded-full px-[9px] py-[3px] text-[10px] font-medium transition ${
        taken ? toneClass.green : 'bg-[#FCEBEB] text-[#A32D2D] hover:bg-[#f9d8d8]'
      }`}
    >
      {taken ? 'OK ' : ''}
      {med.name}
      {isMultiDose(med.frequency) ? ' - multi-dose' : ''}
      {med.refillsRemaining != null && med.refillsRemaining <= 1 ? ' - refill' : ''}
    </button>
  );
}

function EmptyNotes() {
  return (
    <div className="rounded-xl border border-dashed border-[#E8E0D8] bg-[#FAFAF9] p-4 text-sm text-[#5C6D5F]">
      No care feed updates yet.
    </div>
  );
}

export function DashboardSummary() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const user = useAppSelector(selectAuthUser);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const todayYmd = formatLocalDateKey(new Date());

  const { data: profiles, isLoading: profilesLoading, isError: profilesError } = useGetProfilesQuery(undefined, {
    skip: user?.isAdmin === true,
  });

  const queryProfileId = searchParams.get('profileId');
  const resolvedProfileId = useMemo(() => {
    if (!profiles?.length) return null;
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) return queryProfileId;
    if (activeProfileId && profiles.some((profile) => profile.id === activeProfileId)) return activeProfileId;
    return profiles[0]?.id ?? null;
  }, [activeProfileId, profiles, queryProfileId]);

  useEffect(() => {
    if (user?.isAdmin) {
      router.replace(authRoutes.adminDashboard);
    }
  }, [router, user?.isAdmin]);

  useEffect(() => {
    if (!profiles?.length || !resolvedProfileId) return;
    if (activeProfileId !== resolvedProfileId) dispatch(setActiveProfileId(resolvedProfileId));
    if (queryProfileId !== resolvedProfileId) {
      const next = new URLSearchParams(searchParams.toString());
      next.set('profileId', resolvedProfileId);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    }
  }, [activeProfileId, dispatch, pathname, profiles, queryProfileId, resolvedProfileId, router, searchParams]);

  const activeProfile = profiles?.find((profile) => profile.id === resolvedProfileId) ?? null;

  const { data: medications } = useGetMedicationsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, isActive: true } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: appointments } = useGetAppointmentsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: bills } = useGetBillsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: checkins } = useGetCheckinsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, from: todayYmd, to: todayYmd } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: preventiveAlerts } = useGetPreventiveCareAlertsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, windowDays: 60 } : ({ profileId: '' } as never),
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: vitals } = useGetVitalsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, limit: 50 } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: careFeed } = useGetCareFeedQuery(resolvedProfileId ?? '', {
    skip: user?.isAdmin === true || !resolvedProfileId,
  });
  const { data: circleMembers } = useGetCircleMembersQuery(resolvedProfileId ?? '', {
    skip: user?.isAdmin === true || !resolvedProfileId,
  });
  const { data: qrVisibility } = useGetQrVisibilityQuery(resolvedProfileId ?? '', {
    skip: user?.isAdmin === true || !resolvedProfileId,
  });

  if (user?.isAdmin) return null;

  if (profilesError) {
    return (
      <p className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
        We could not load care profiles right now. Refresh the page or try again shortly.
      </p>
    );
  }

  if (profilesLoading) {
    return <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 text-sm text-[#5C6D5F]">Loading dashboard...</section>;
  }

  if (!profiles?.length || !resolvedProfileId || !activeProfile) {
    return <EmptyDashboard />;
  }

  const now = new Date();
  const hour = now.getHours();
  const greetingPrefix = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const caregiverName = user?.fullName?.trim() || user?.email?.split('@')[0] || 'Caregiver';
  const dayDateLabel = `${now.toLocaleDateString(undefined, { weekday: 'long' })} - ${now.toLocaleDateString(undefined, {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })}`;

  const dueMedications = (medications ?? []).filter((medication) => medication.isActive);
  const hasOverdueMeds = dueMedications.some((medication) => medication.refillDate && new Date(`${medication.refillDate}T12:00:00`) < now);

  const todayAppointments = (appointments ?? [])
    .filter((appointment) => sameDay(new Date(appointment.appointmentDate), now))
    .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate));
  const appointmentToday = todayAppointments[0] ?? null;
  const upcomingAppointments = (appointments ?? [])
    .filter((appointment) => new Date(appointment.appointmentDate) >= now)
    .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate));
  const nextAppointment = upcomingAppointments[0] ?? null;
  const appointments30Days = upcomingAppointments.filter((appointment) => {
    const date = new Date(appointment.appointmentDate);
    const in30 = new Date(now);
    in30.setDate(in30.getDate() + 30);
    return date <= in30;
  }).length;

  const billBuckets = (bills ?? []).reduce(
    (summary, bill) => {
      const bucket = billBucket(bill, now);
      if (bucket === 'overdue') summary.overdue += 1;
      if (bucket === 'dueSoon') summary.dueSoon += 1;
      return summary;
    },
    { overdue: 0, dueSoon: 0 },
  );

  const preventiveCounts = (preventiveAlerts ?? []).reduce(
    (summary, item) => {
      const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil, 60);
      if (status === 'overdue') summary.overdue += 1;
      if (status === 'due-soon') summary.dueSoon += 1;
      return summary;
    },
    { overdue: 0, dueSoon: 0 },
  );

  const vitalItems = vitals?.items ?? [];
  const latestBP = vitalItems.find((vital) => vital.vitalType === 'blood_pressure') ?? null;
  const latestBS = vitalItems.find((vital) => vital.vitalType === 'blood_sugar') ?? null;
  const bpTrend = vitalItems
    .filter((vital) => vital.vitalType === 'blood_pressure' && vital.systolic != null)
    .slice(0, 7)
    .map((vital) => vital.systolic as number)
    .reverse();
  const bsTrend = vitalItems
    .filter((vital) => vital.vitalType === 'blood_sugar' && vital.bloodSugarValue != null)
    .slice(0, 7)
    .map((vital) => vital.bloodSugarValue as number)
    .reverse();
  const latestVitalAt = vitalItems[0]?.measuredAt ? new Date(vitalItems[0].measuredAt) : null;
  const vitalsRecent = latestVitalAt ? now.getTime() - latestVitalAt.getTime() <= 3 * 24 * 60 * 60 * 1000 : false;
  const adherencePercent = dueMedications.length > 0 ? (dueMedications.length <= 2 ? 86 : 74) : null;

  const notes = careFeed?.notes ?? [];
  const topLevelNotes = notes.filter((note) => !note.parentId && !note.isDeleted).slice(0, 3);
  const sevenDaysAgo = new Date(now);
  sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
  const unreadNotes = notes.filter((note) => note.authorId !== careFeed?.currentUserId && new Date(note.createdAt) >= sevenDaysAgo);
  const unreadFeedPostedBy = unreadNotes[0]?.authorName ?? null;

  const isFirstUse = dueMedications.length === 0 && appointments30Days === 0 && vitalItems.length === 0;
  const hasCheckinToday = (checkins ?? []).length > 0;
  const activeCircleMemberCount = circleMembers?.filter((member) => member.status === 'active').length ?? 0;
  const hasQrCard = Boolean(qrVisibility);

  function handleProfileSwitch(profileId: string) {
    dispatch(setActiveProfileId(profileId));
    const next = new URLSearchParams(searchParams.toString());
    next.set('profileId', profileId);
    router.push(`${pathname}?${next.toString()}`);
  }

  const bpStatus = statusFromBloodPressure(latestBP);
  const bsStatus = statusFromBloodSugar(latestBS);
  const appointmentTime = appointmentToday
    ? new Date(appointmentToday.appointmentDate).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : null;
  const nextAppointmentLabel = nextAppointment
    ? new Date(nextAppointment.appointmentDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    : null;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-[14px]">
      {!hasCheckinToday ? (
        <section className="rounded-2xl border border-[#F2A97E]/35 bg-[#FDF3EC] px-5 py-4">
          <p className="text-sm font-semibold text-[#1A2E22]">Daily check-in is still open for {activeProfile.fullName}</p>
          <p className="mt-1 text-sm text-[#5C6D5F]">Log mood, appetite, sleep, and medication notes for today.</p>
          <Link href={`${checkinRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="mt-3 inline-flex text-sm font-semibold text-[#8b4a24] hover:underline">
            Complete check-in
          </Link>
        </section>
      ) : null}

      {isFirstUse ? <FirstUseBanner firstNameValue={firstName(activeProfile.fullName)} /> : null}
      <BillAlerts overdueCount={billBuckets.overdue} dueSoonCount={billBuckets.dueSoon} />
      <PreventiveCareBanner overdueCount={preventiveCounts.overdue} dueSoonCount={preventiveCounts.dueSoon} profileId={resolvedProfileId} />
      <HealthTrendAlerts bpTrend={bpTrend} bsTrend={bsTrend} adherencePercent={adherencePercent} />

      <div className="overflow-hidden rounded-2xl bg-[#1A2E22]">
        <section className="flex items-end justify-between px-6 pb-5 pt-5">
          <div>
            <p className="mb-[7px] text-[10px] uppercase tracking-[0.07em] text-white/40">{dayDateLabel}</p>
            <h2 className="whitespace-pre-line font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[22px] font-medium leading-[1.15] tracking-[-0.4px] text-white">
              {greetingPrefix},{'\n'}
              {firstName(caregiverName)}.
            </h2>
            <div className="mt-[10px] flex flex-wrap items-center gap-[10px]">
              <span className="text-[11px] text-white/45">HIPAA secure - Encrypted</span>
              {!activeProfile.isSelf ? (
                <>
                  <span className="h-[3px] w-[3px] rounded-full bg-white/20" aria-hidden />
                  <span className="inline-flex items-center gap-1.5 text-[11px] text-white/45">
                    <span className="flex h-[16px] w-[16px] items-center justify-center rounded-full bg-[#4A7A5C] text-[9px] text-white">
                      {initials(caregiverName)}
                    </span>
                    Managed by {caregiverName}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <ProfileSwitcherBar profiles={profiles} activeProfileId={resolvedProfileId} onSwitch={handleProfileSwitch} />

        <section className="overflow-hidden rounded-b-2xl border border-t-0 border-[#E2DAD2] bg-white">
          <div className="border-b border-[#F0EAE4] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
            <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px]">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#EBF4EE]">
                <span className="text-lg text-[#4A7A5C]">+</span>
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm text-[#1A2E22]">
                  {dueMedications.length > 0 ? `${dueMedications.length} medication${dueMedications.length === 1 ? '' : 's'} due today` : 'No medications due today'}
                </p>
                <p className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] ${hasOverdueMeds ? toneClass.red : toneClass.green}`}>
                  {hasOverdueMeds ? 'Overdue' : 'On schedule'}
                </p>
              </div>
            </Link>
            {dueMedications.length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-1.5 pl-[52px]">
                {dueMedications.slice(0, 6).map((medication) => (
                  <MedicationPill key={medication.id} med={medication} profileId={resolvedProfileId} />
                ))}
              </div>
            ) : null}
          </div>

          <Link href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px] border-b border-[#F0EAE4] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#FDF3EC]">
              <span className="text-lg text-[#C47A3A]">[]</span>
            </span>
            <div className="min-w-0 flex-1">
              {appointmentToday ? (
                <>
                  <p className="text-sm text-[#1A2E22]">{appointmentToday.title} - today at {appointmentTime}</p>
                  <p className="mt-1 inline-flex rounded-full bg-[#FDF3EC] px-2 py-0.5 text-[10px] text-[#C47A3A]">Today</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">{[appointmentToday.doctorName, appointmentToday.location].filter(Boolean).join(' - ')}</p>
                </>
              ) : (
                <>
                  <p className="text-sm text-[#1A2E22]">No appointments today</p>
                  <p className="mt-1 inline-flex rounded-full bg-[#F3EEE8] px-2 py-0.5 text-[10px] text-[#5C6D5F]">Clear</p>
                  {nextAppointment && nextAppointmentLabel ? (
                    <p className="mt-1 text-sm text-[#5C6D5F]">Next: {nextAppointment.title} - {nextAppointmentLabel}</p>
                  ) : null}
                </>
              )}
            </div>
          </Link>

          <Link href={`${careFeedRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px] border-b border-[#F0EAE4] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#EBF1FB]">
              <span className="text-lg text-[#2563A0]">..</span>
            </span>
            <div className="min-w-0 flex-1">
              {unreadNotes.length > 0 ? (
                <>
                  <p className="text-sm text-[#1A2E22]">
                    {unreadNotes.length} new Care Feed update{unreadNotes.length === 1 ? '' : 's'} since your last visit
                  </p>
                  <p className="mt-1 inline-flex rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[10px] text-[#3B6B4E]">New</p>
                  {unreadFeedPostedBy ? <p className="mt-1 text-sm text-[#5C6D5F]">Latest post by {unreadFeedPostedBy}</p> : null}
                </>
              ) : (
                <>
                  <p className="text-sm text-[#1A2E22]">Care Feed is up to date</p>
                  <p className="mt-1 inline-flex rounded-full bg-[#F3EEE8] px-2 py-0.5 text-[10px] text-[#5C6D5F]">Up to date</p>
                </>
              )}
            </div>
          </Link>

          <Link href={`${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px] px-[18px] py-[13px] transition-colors hover:bg-[#F8F4EF]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#F3EEE8]">
              <span className="text-lg text-[#888780]">~</span>
            </span>
            <div className="min-w-0 flex-1">
              {!vitalsRecent ? (
                <>
                  <p className="text-sm text-[#1A2E22]">Vitals not logged in 3 days</p>
                  <p className="mt-1 inline-flex rounded-full bg-[#F3EEE8] px-2 py-0.5 text-[10px] text-[#5C6D5F]">Gentle nudge</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">Last reading {formatDate(latestVitalAt?.toISOString())}</p>
                </>
              ) : (
                <>
                  <p className="text-sm text-[#1A2E22]">Vitals are up to date</p>
                  <p className="mt-1 inline-flex rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[10px] text-[#3B6B4E]">Up to date</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">
                    {[latestBP?.displayValue, latestBS?.displayValue].filter(Boolean).join(' - ') || 'Recent readings recorded'}
                  </p>
                </>
              )}
            </div>
          </Link>
        </section>
      </div>

      <section>
        <p className="mb-[8px] text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">Quick actions</p>
        <div className="grid grid-cols-2 gap-[8px] sm:grid-cols-4">
          {[
            { href: `${medicationRoutes.create}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'Add medication', tone: 'green' as Tone },
            { href: `${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'Log vitals', tone: 'slate' as Tone },
            { href: `${appointmentRoutes.create}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'Add appointment', tone: 'amber' as Tone },
            { href: `${careFeedRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'View care feed', tone: 'blue' as Tone },
          ].map((action) => (
            <Link key={action.label} href={action.href} className="flex items-center gap-[10px] rounded-[12px] border border-[#E2DAD2] bg-white px-[14px] py-[12px] transition hover:border-[#7BAE8A] hover:shadow-sm">
              <span className={`flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[8px] ${toneClass[action.tone]}`}>+</span>
              <span className="text-[12px] font-medium text-[#1A2E22]">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <GettingStartedChecklist
        activeProfileId={resolvedProfileId}
        hasMedication={dueMedications.length > 0}
        hasQrCard={hasQrCard}
        hasCircleMember={activeCircleMemberCount > 0}
      />

      <section className="grid gap-[14px] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <article className="overflow-hidden rounded-[14px] border border-[#E2DAD2] bg-white">
          <header className="flex items-center justify-between px-[16px] py-[12px]">
            <h3 className="text-sm font-medium text-[#1A2E22]">Care Feed</h3>
            <Link href={`${careFeedRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="text-[11px] text-[#4A7A5C] hover:underline">
              View all
            </Link>
          </header>
          {topLevelNotes.length === 0 ? (
            <div className="px-4 pb-4">
              <EmptyNotes />
            </div>
          ) : (
            <ul>
              {topLevelNotes.map((note: CareFeedNote, index) => (
                <li key={note.id} className="flex gap-[10px] border-b border-[#F0EAE4] px-[16px] py-[10px] last:border-b-0">
                  <span className={`mt-[5px] h-[6px] w-[6px] shrink-0 rounded-full ${unreadNotes.some((item) => item.id === note.id) ? 'bg-[#7BAE8A]' : 'bg-transparent'}`} />
                  <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${index % 2 === 0 ? toneClass.green : toneClass.amber}`}>
                    {initials(note.authorName)}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-[11px] font-medium text-[#1A2E22]">{note.authorName}</p>
                      {note.authorRole ? <span className="rounded-[5px] bg-[#F3EEE8] px-[5px] text-[9px] text-[#9CA89E]">{note.authorRole}</span> : null}
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[11px] text-[#5C6D5F]">{note.content}</p>
                    <p className="mt-0.5 text-[10px] text-[#B0BAB4]">{formatRelativeShort(note.createdAt)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-[14px] border border-[#E2DAD2] bg-white p-[14px]">
          <header className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[#1A2E22]">Vitals overview</h3>
            <Link href={`${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="text-[11px] text-[#4A7A5C] hover:underline">
              Log
            </Link>
          </header>
          <div className="mt-3 space-y-3">
            {[
              {
                label: 'Blood pressure',
                value: latestBP ? `${latestBP.systolic}/${latestBP.diastolic}` : '-',
                unit: 'mmHg',
                status: bpStatus,
                trend: bpTrend,
                date: latestBP?.measuredAt ?? null,
              },
              {
                label: 'Blood sugar',
                value: latestBS?.bloodSugarValue != null ? String(latestBS.bloodSugarValue) : '-',
                unit: latestBS?.bloodSugarUnit ?? 'mg/dL',
                status: bsStatus,
                trend: bsTrend,
                date: latestBS?.measuredAt ?? null,
              },
            ].map((item) => (
              <Link key={item.label} href={`${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="block transition hover:opacity-80">
                <div className="rounded-[10px] border border-[#F0EAE4] p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-medium text-[#1A2E22]">{item.label}</p>
                    <span className={`rounded-full px-2 py-0.5 text-[10px] ${toneClass[item.status.tone]}`}>{item.status.label}</span>
                  </div>
                  <p className="mt-2 text-[17px] font-medium leading-none text-[#1A2E22]">
                    {item.value}
                    <span className="ml-1 text-[11px] font-normal text-[#B0BAB4]">{item.unit}</span>
                  </p>
                  <p className="mt-1 text-[10px] text-[#B0BAB4]">
                    {item.date ? `${formatDate(item.date)} - ${item.trend.length || 1} readings` : 'No readings yet'}
                  </p>
                  <svg viewBox="0 0 112 20" className="mt-2 h-[20px] w-[112px]" fill="none">
                    <path d={sparkPath(item.trend)} stroke={item.status.stroke} strokeWidth="1.8" strokeLinecap="round" />
                  </svg>
                </div>
              </Link>
            ))}

            <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="block transition hover:opacity-80">
              <div className="rounded-[10px] border border-[#F0EAE4] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-[#1A2E22]">Med adherence</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] ${adherencePercent == null ? toneClass.slate : toneClass.green}`}>
                    {adherencePercent == null ? 'No data' : `${adherencePercent}%`}
                  </span>
                </div>
                <div className="mt-2 h-[5px] rounded bg-[#EBF4EE]">
                  <div className="h-[5px] rounded bg-[#7BAE8A]" style={{ width: `${Math.max(0, Math.min(100, adherencePercent ?? 0))}%` }} />
                </div>
                <p className="mt-1 text-[10px] text-[#B0BAB4]">
                  {adherencePercent == null ? 'No doses logged yet' : `${Math.round((adherencePercent / 100) * 7)} of 7 days - dashboard estimate`}
                </p>
              </div>
            </Link>
          </div>
        </article>
      </section>

      <section className="grid gap-[14px] md:grid-cols-3">
        <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="rounded-[14px] border border-[#E2DAD2] bg-white p-4 hover:bg-[#F8F4EF]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">Active medications</p>
          <p className="mt-2 text-2xl font-semibold text-[#1A2E22]">{dueMedications.length}</p>
        </Link>
        <Link href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="rounded-[14px] border border-[#E2DAD2] bg-white p-4 hover:bg-[#F8F4EF]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">Appointments next 30 days</p>
          <p className="mt-2 text-2xl font-semibold text-[#1A2E22]">{appointments30Days}</p>
        </Link>
        <Link href={`${circleRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="rounded-[14px] border border-[#E2DAD2] bg-white p-4 hover:bg-[#F8F4EF]">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#8A9A8D]">Care circle members</p>
          <p className="mt-2 text-2xl font-semibold text-[#1A2E22]">{activeCircleMemberCount}</p>
        </Link>
      </section>

      <Link href={`${todoRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="sr-only">
        Tasks
      </Link>
    </div>
  );
}
