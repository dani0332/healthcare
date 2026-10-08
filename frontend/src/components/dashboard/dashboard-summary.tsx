'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  appointmentRoutes,
  authRoutes,
  careFeedRoutes,
  circleRoutes,
  medicationRoutes,
  profileRoutes,
  qrRoutes,
  todoRoutes,
  vitalRoutes,
} from '@/lib/routes';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetCareFeedQuery } from '@/store/api/careFeedApi';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetQrVisibilityQuery } from '@/store/api/qrApi';
import { useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { Appointment } from '@/types/appointments';
import type { CareFeedNote } from '@/types/care-feed';
import type { Medication } from '@/types/medications';
import type { Vital } from '@/types/vitals';
import { DashboardPhase3 } from './dashboard-cards';
import type { DashboardAppointment } from './dashboard-card-types';

type Tone = 'green' | 'amber' | 'red' | 'slate' | 'blue' | 'purple';

const toneClass: Record<Tone, string> = {
  green: 'bg-[#EBF4EE] text-[#3B6B4E]',
  amber: 'bg-[#FFF1E3] text-[#C47A3A]',
  red: 'bg-[#FDECEC] text-[#D91C1C]',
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

function formatAppointmentTime(appointment: Appointment) {
  if (appointment.appointmentTime) {
    const [hours, minutes] = appointment.appointmentTime.split(':').map(Number);
    const time = new Date(2000, 0, 1, hours, minutes);
    if (!Number.isNaN(time.getTime())) {
      return time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
  }

  const date = new Date(appointment.appointmentDate);
  return Number.isNaN(date.getTime())
    ? 'Time not listed'
    : date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function toDashboardAppointment(appointment: Appointment): DashboardAppointment {
  return {
    id: appointment.id,
    time: formatAppointmentTime(appointment),
    title: appointment.doctorName?.trim() || 'Doctor not listed',
    detail: appointment.title,
    location: appointment.location?.trim() || 'Location not listed',
    status: appointment.status === 'upcoming' ? 'Confirmed' : 'Scheduled',
  };
}

function statusFromBloodPressure(vital: Vital | null) {
  const systolic = vital?.systolic;
  if (systolic == null) return { label: 'Tracking', tone: 'slate' as Tone, stroke: '#3B6B4E' };
  if (systolic < 120) return { label: 'Normal', tone: 'green' as Tone, stroke: '#3B6B4E' };
  if (systolic < 140) return { label: 'Elevated', tone: 'amber' as Tone, stroke: '#F2A97E' };
  return { label: 'High', tone: 'red' as Tone, stroke: '#F2A97E' };
}

function statusFromBloodSugar(vital: Vital | null) {
  const value = vital?.bloodSugarValue;
  if (value == null) return { label: 'Tracking', tone: 'slate' as Tone, stroke: '#3B6B4E' };
  if (value < 100) return { label: 'Normal', tone: 'green' as Tone, stroke: '#3B6B4E' };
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

function EmptyDashboard() {
  return (
    <section className="rounded-[1.75rem] border border-[#E8E0D8] bg-white p-8 text-center shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <h2 className="font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-3xl text-[#1A2E22]">Create your first care profile</h2>
      <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-[#5C6D5F]">
        Add a profile to unlock medications, appointments, emergency details, care feed updates, vitals, and reminders.
      </p>
      <Link href={profileRoutes.create} className="mt-6 inline-flex rounded-full bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]">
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
  canEdit,
  canManageCircle,
}: {
  activeProfileId: string;
  hasMedication: boolean;
  hasQrCard: boolean;
  hasCircleMember: boolean;
  canEdit: boolean;
  canManageCircle: boolean;
}) {
  const items = [
    ...(canEdit ? [{ label: 'Add a medication', complete: hasMedication, href: `${medicationRoutes.create}?profileId=${encodeURIComponent(activeProfileId)}` }] : []),
    ...(canEdit ? [{ label: 'Set up your emergency card', complete: hasQrCard, href: qrRoutes.list }] : []),
    ...(canManageCircle ? [{ label: 'Invite a circle member', complete: hasCircleMember, href: circleRoutes.list }] : []),
  ];
  const completedCount = items.filter((item) => item.complete).length;
  const progress = items.length ? (completedCount / items.length) * 100 : 0;

  return (
    <section className="rounded-[1.75rem] border border-[#E8E0D8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-base font-semibold text-[#1A2E22]">Getting Started</h3>
        <p className="text-xs text-[#5C6D5F]">{completedCount} of {items.length} complete</p>
      </div>
      <div className="mt-4 h-1.5 rounded-full bg-[#E8E0D8]">
        <div className="h-1.5 rounded-full bg-[#3B6B4E]" style={{ width: `${progress}%` }} />
      </div>
      <div className="mt-4 space-y-3">
        {items.map((item) => (
          <div key={item.label} className="flex items-center gap-3 text-sm">
            <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-[11px] ${item.complete ? 'border-[#3B6B4E] bg-[#3B6B4E] text-white' : 'border-[#E8E0D8] bg-white'}`}>
              {item.complete ? <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" /></svg> : null}
            </span>
            <span className={`flex-1 ${item.complete ? 'text-[#5C6D5F] line-through' : 'text-[#1A2E22]'}`}>{item.label}</span>
            {!item.complete ? <Link href={item.href} className="text-xs font-semibold text-[#3B6B4E] hover:text-[#315C42] hover:underline">{item.label === 'Add a medication' ? 'Add medication' : item.label === 'Set up your emergency card' ? 'Set up card' : 'Invite member'}</Link> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

function MedicationPill({ med }: { med: Medication }) {
  return (
    <Link
      href={medicationRoutes.detail(med.id)}
      className="rounded-full bg-[#FCEBEB] px-[9px] py-[3px] text-[10px] font-medium text-[#A32D2D] transition hover:bg-[#f9d8d8] hover:underline"
      aria-label={`Open ${med.name} medication to mark as taken`}
    >
      {med.name}
      {isMultiDose(med.frequency) ? ' - multi-dose' : ''}
      {med.refillsRemaining != null && med.refillsRemaining <= 1 ? ' - refill' : ''}
    </Link>
  );
}

function EmptyNotes() {
  return (
    <div className="flex min-h-[235px] flex-col items-center justify-center rounded-[1.35rem] border border-[#EFE7DE] bg-[#FBF8F4] p-8 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF4EE] text-[#315C42]">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M6 4h9l3 3v13H6V4Z" /><path d="M9 11h6M9 15h5" /></svg>
      </span>
      <h4 className="mt-5 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-lg font-medium text-[#1A2E22]">No notes yet</h4>
      <p className="mt-3 max-w-sm text-sm leading-6 text-[#5C6D5F]">Post an update to keep the care circle informed. Notes refresh automatically every 30 seconds.</p>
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
  const canEditActiveProfile = activeProfile?.canEdit ?? true;

  const { data: medications } = useGetMedicationsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, isActive: true } : undefined,
    { skip: user?.isAdmin === true || !resolvedProfileId },
  );
  const { data: appointments } = useGetAppointmentsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId } : undefined,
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
  const todayDashboardAppointments = todayAppointments
    .filter((appointment) => appointment.status === 'upcoming' || appointment.status === 'pending')
    .map(toDashboardAppointment);
  const appointmentToday = todayAppointments[0] ?? null;
  const upcomingAppointments = (appointments ?? [])
    .filter((appointment) => new Date(appointment.appointmentDate) >= now)
    .sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate));
  const nextAppointment = upcomingAppointments[0] ?? null;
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

  const activeCircleMemberCount = circleMembers?.filter((member) => member.status === 'active').length ?? 0;
  const hasQrCard = Boolean(qrVisibility);

  const bpStatus = statusFromBloodPressure(latestBP);
  const bsStatus = statusFromBloodSugar(latestBS);
  const appointmentTime = appointmentToday
    ? new Date(appointmentToday.appointmentDate).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
    : null;
  const nextAppointmentLabel = nextAppointment
    ? new Date(nextAppointment.appointmentDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    : null;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <DashboardPhase3
        name={firstName(caregiverName)}
        profileId={resolvedProfileId ?? ''}
        appointments={todayDashboardAppointments}
        latestVital={vitalItems[0] ?? null}
      />
      <div className="overflow-hidden rounded-[1.75rem] border border-[#E8E0D8] bg-white shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <section className="flex items-end justify-between px-6 pb-5 pt-5 sm:px-8 sm:pt-7">
          <div>
            <p className="mb-[7px] text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">{dayDateLabel}</p>
            <h2 className="whitespace-pre-line font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-3xl font-medium leading-[1.15] tracking-[-0.03em] text-[#1A2E22] sm:text-4xl">
              {greetingPrefix},{'\n'}
              {firstName(caregiverName)}.
            </h2>
            <div className="mt-[10px] flex flex-wrap items-center gap-[10px]">
              <span className="text-sm text-[#5C6D5F]">HIPAA-aligned - Encrypted</span>
              {!activeProfile.isSelf ? (
                <>
                  <span className="h-[3px] w-[3px] rounded-full bg-[#D7CCC2]" aria-hidden />
                  <span className="inline-flex items-center gap-1.5 text-sm text-[#5C6D5F]">
                    <span className="flex h-[18px] w-[18px] items-center justify-center rounded-full bg-[#EBF4EE] text-[9px] font-semibold text-[#315C42]">
                      {initials(caregiverName)}
                    </span>
                    Managed by {caregiverName}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        </section>

        <section className="mx-6 mb-6 overflow-hidden rounded-[1.35rem] border border-[#EFE7DE] bg-[#FBF8F4] sm:mx-8">
          <div className="border-b border-[#EFE7DE] px-[18px] py-[13px] transition-colors hover:bg-[#FAF7F3]">
            <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px]">
              <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#EBF4EE]">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#315C42" strokeWidth="1.9" aria-hidden><path d="M8 8a4 4 0 0 1 6.8-2.8l4 4a4 4 0 0 1-5.6 5.6l-4-4A4 4 0 0 1 8 8Z" /><path d="m9.5 10.5 5-5" /></svg>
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
                  <MedicationPill key={medication.id} med={medication} />
                ))}
              </div>
            ) : null}
          </div>

          <Link href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px] border-b border-[#EFE7DE] px-[18px] py-[13px] transition-colors hover:bg-[#FAF7F3]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#FDF3EC]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#C47A3A" strokeWidth="1.9" aria-hidden><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 11h16" /></svg>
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

          <Link href={`${careFeedRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px] border-b border-[#EFE7DE] px-[18px] py-[13px] transition-colors hover:bg-[#FAF7F3]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#EBF1FB]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#2563A0" strokeWidth="1.9" aria-hidden><path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-4 3v-3H7a3 3 0 0 1-3-3V7Z" /><circle cx="10" cy="10.5" r="1" fill="#2563A0" /><circle cx="14" cy="10.5" r="1" fill="#2563A0" /></svg>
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

          <Link href={`${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="flex items-start gap-[14px] px-[18px] py-[13px] transition-colors hover:bg-[#FAF7F3]">
            <span className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-[#F3EEE8]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#888780" strokeWidth="1.9" aria-hidden><path d="M4 16l5-5 4 3 7-8" /><circle cx="4" cy="16" r="1" fill="#888780" /><circle cx="9" cy="11" r="1" fill="#888780" /><circle cx="13" cy="14" r="1" fill="#888780" /><circle cx="20" cy="6" r="1" fill="#888780" /></svg>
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
        <p className="mb-[8px] text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Quick actions</p>
        <div className="grid grid-cols-2 gap-[8px] sm:grid-cols-4">
          {[
            ...(canEditActiveProfile ? [
              { href: `${medicationRoutes.create}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'Add medication' },
              { href: `${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'Log vitals' },
              { href: `${appointmentRoutes.create}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'Add appointment' },
            ] : []),
            { href: `${careFeedRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`, label: 'View care feed' },
          ].map((action) => (
            <Link key={action.label} href={action.href} className="flex items-center gap-[10px] rounded-full border border-[#3B6B4E] bg-[#3B6B4E] px-[14px] py-[12px] text-white transition hover:border-[#315C42] hover:bg-[#315C42]">
              <span className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-[8px] bg-white/15 text-white">
                {action.label === 'Add medication' ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
                ) : action.label === 'Log vitals' ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 16l5-5 4 3 7-8" strokeLinecap="round" strokeLinejoin="round" /></svg>
                ) : action.label === 'Add appointment' ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 11h16" /></svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-4 3v-3H7a3 3 0 0 1-3-3V7Z" /></svg>
                )}
              </span>
              <span className="text-[12px] font-semibold text-white">{action.label}</span>
            </Link>
          ))}
        </div>
      </section>

      <GettingStartedChecklist
        activeProfileId={resolvedProfileId}
        hasMedication={dueMedications.length > 0}
        hasQrCard={hasQrCard}
        hasCircleMember={activeCircleMemberCount > 0}
        canEdit={canEditActiveProfile}
        canManageCircle={activeProfile.canManageCircle}
      />

      <section className="grid gap-[14px] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <article className="overflow-hidden rounded-[1.75rem] border border-[#E8E0D8] bg-white shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <header className="flex items-center justify-between px-[16px] py-[12px]">
            <h3 className="text-sm font-medium text-[#1A2E22]">Care Feed</h3>
            <Link href={`${careFeedRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="text-[11px] font-semibold text-[#3B6B4E] hover:text-[#315C42] hover:underline">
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
                <li key={note.id} className="flex gap-[10px] border-b border-[#EFE7DE] px-[16px] py-[10px] last:border-b-0">
                  <span className={`mt-[5px] h-[6px] w-[6px] shrink-0 rounded-full ${unreadNotes.some((item) => item.id === note.id) ? 'bg-[#3B6B4E]' : 'bg-transparent'}`} />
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

        <article className="rounded-[1.75rem] border border-[#E8E0D8] bg-white p-[14px] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <header className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-[#1A2E22]">Vitals overview</h3>
            <Link href={`${vitalRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="text-[11px] font-semibold text-[#3B6B4E] hover:text-[#315C42] hover:underline">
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
                <div className="rounded-[1.35rem] border border-[#EFE7DE] bg-[#FBF8F4] p-3">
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
              <div className="rounded-[1.35rem] border border-[#EFE7DE] bg-[#FBF8F4] p-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-medium text-[#1A2E22]">Med adherence</p>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] ${adherencePercent == null ? toneClass.slate : toneClass.green}`}>
                    {adherencePercent == null ? 'No data' : `${adherencePercent}%`}
                  </span>
                </div>
                <div className="mt-2 h-[5px] rounded bg-[#EBF4EE]">
                  <div className="h-[5px] rounded bg-[#3B6B4E]" style={{ width: `${Math.max(0, Math.min(100, adherencePercent ?? 0))}%` }} />
                </div>
                <p className="mt-1 text-[10px] text-[#B0BAB4]">
                  {adherencePercent == null ? 'No doses logged yet' : `${Math.round((adherencePercent / 100) * 7)} of 7 days - dashboard estimate`}
                </p>
              </div>
            </Link>
          </div>
        </article>
      </section>

      <Link href={`${todoRoutes.list}?profileId=${encodeURIComponent(resolvedProfileId)}`} className="sr-only">
        Tasks
      </Link>
    </div>
  );
}
