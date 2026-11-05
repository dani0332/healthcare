import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getAppointmentErrorMessage } from '@/lib/appointments';
import { appointmentRoutes } from '@/lib/routes';
import { useUpdateAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment } from '@/types/appointments';
import type { AppointmentStatus } from '@/types/appointments';
import { StatusDropdown } from './appointments-table';
import { RescheduleDialog } from './reschedule-dialog';

type OverviewValue = {
  value: string;
  /** Nothing was recorded, so `value` is a placeholder rather than the appointment's own. */
  isMissing?: boolean;
};

type AppointmentOverviewItem = {
  appointment: Appointment;
  id: string;
  doctorName: OverviewValue;
  specialty: OverviewValue;
  clinic: OverviewValue;
  dateLabel: OverviewValue;
  timeLabel: OverviewValue;
  status: AppointmentStatus;
  caregiverName: OverviewValue;
  avatarClassName: string;
};

type PreviousVisitItem = {
  id: string;
  dateLabel: OverviewValue;
  doctorName: OverviewValue;
  specialty: OverviewValue;
  clinic: OverviewValue;
  status: 'upcoming' | 'completed';
  /** The row the item was built from, so Reschedule has the real appointment to act on. */
  source: Appointment;
};

/**
 * One field of an appointment, or a note that it was never filled in.
 *
 * Each of these used to carry a bold green "Static" badge -- a note to whoever was building
 * the page, shipped to the people using it. A missing value now simply reads as missing, in
 * the muted grey the rest of the app uses for absent information.
 */
function FieldValue({ value }: { value: OverviewValue }) {
  if (value.isMissing) {
    return <span className="font-normal text-[#8A9590]">{value.value}</span>;
  }

  return <>{value.value}</>;
}

function formatDateLabel(appointment: Appointment): OverviewValue {
  const dateValue = appointment.appointmentDay ? new Date(`${appointment.appointmentDay}T12:00:00`) : new Date(appointment.appointmentDate);
  if (Number.isNaN(dateValue.getTime())) return { value: 'Date not listed', isMissing: true };
  return { value: new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }).format(dateValue) };
}

function formatTimeLabel(appointment: Appointment): OverviewValue {
  if (!appointment.appointmentTime) return { value: 'Time not listed', isMissing: true };
  const [hours, minutes] = appointment.appointmentTime.split(':').map(Number);
  const dateValue = new Date(2000, 0, 1, hours, minutes);
  if (Number.isNaN(dateValue.getTime())) return { value: 'Time not listed', isMissing: true };
  return { value: new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' }).format(dateValue) };
}

function toOverviewAppointment(appointment: Appointment, index: number): AppointmentOverviewItem {
  return {
    appointment,
    id: appointment.id,
    doctorName: appointment.doctorName ? { value: appointment.doctorName } : { value: 'Doctor not listed', isMissing: true },
    specialty: appointment.specialty ? { value: appointment.specialty } : { value: 'Specialty not listed', isMissing: true },
    clinic: appointment.location ? { value: appointment.location } : { value: 'Location not listed', isMissing: true },
    dateLabel: formatDateLabel(appointment),
    timeLabel: formatTimeLabel(appointment),
    status: appointment.status,
    caregiverName: appointment.assignedMember
      ? { value: appointment.assignedMember.name }
      : { value: 'Nobody assigned', isMissing: true },
    avatarClassName: ['bg-[#D9C9B8]', 'bg-[#D6E8E0]', 'bg-[#D9E2EA]'][index % 3],
  };
}

function toPreviousVisit(appointment: Appointment, index: number): PreviousVisitItem {
  const overview = toOverviewAppointment(appointment, index);
  return { id: overview.id, dateLabel: overview.dateLabel, doctorName: overview.doctorName, specialty: overview.specialty, clinic: overview.clinic, status: 'completed', source: appointment };
}

function CalendarIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" strokeLinecap="round" />
    </svg>
  );
}

function ClockIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LocationIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M12 21s7-5.1 7-11a7 7 0 1 0-14 0c0 5.9 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

function UserIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="8" r="3.5" />
      <path d="M5 20c1.2-4 4-6 7-6s5.8 2 7 6" strokeLinecap="round" />
    </svg>
  );
}

function ChevronRightIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="m9 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function DoctorAvatar({ name, className, size = 'large' }: { name: string; className: string; size?: 'large' | 'medium' }) {
  const initials = name
    .replace(/^Dr\.\s*/i, '')
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2);

  const sizeClass = size === 'medium' ? 'h-16 w-16 text-base' : 'h-[72px] w-[72px] text-lg';

  return (
    <span className={`flex shrink-0 items-center justify-center rounded-full font-bold text-[#1A2E22] ring-4 ring-white ${sizeClass} ${className}`}>
      {initials}
    </span>
  );
}

function StatusBadge({ status }: { status: AppointmentOverviewItem['status'] }) {
  return (
    <span className="inline-flex h-[31px] min-w-[95px] items-center justify-center rounded-md bg-[#EEF8F1] px-4 text-sm font-medium text-[#078834]">
      {status === 'completed' ? 'Completed' : 'Upcoming'}
    </span>
  );
}

function AppointmentCard({
  appointment,
  canEdit,
  isUpdatingStatus,
  onStatusChange,
}: {
  appointment: AppointmentOverviewItem;
  canEdit: boolean;
  isUpdatingStatus: boolean;
  onStatusChange: (appointment: Appointment, status: Extract<AppointmentStatus, 'completed' | 'cancelled'>) => void;
}) {
  return (
    <article className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-4 sm:px-5 sm:py-5">
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(230px,1fr)_auto] lg:items-center">
        <div className="flex min-w-0 items-center gap-4">
          <DoctorAvatar name={appointment.doctorName.value} className={appointment.avatarClassName} />
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-[#1A2E22]"><FieldValue value={appointment.doctorName} /></h3>
            <p className="mt-1 truncate text-sm font-medium text-[#078834]"><FieldValue value={appointment.specialty} /></p>
            <p className="mt-2 flex items-center gap-2 truncate text-sm text-[#1A2E22]">
              <LocationIcon />
              <FieldValue value={appointment.clinic} />
            </p>
          </div>
        </div>

        <div className="grid gap-2 border-t border-[#DCE8E0] pt-4 sm:grid-cols-3 sm:items-center lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          <p className="flex items-center gap-2 text-sm font-medium text-[#1A2E22]">
            <CalendarIcon />
            <FieldValue value={appointment.dateLabel} />
          </p>
          <p className="flex items-center gap-2 text-sm font-medium text-[#1A2E22]">
            <ClockIcon />
            <FieldValue value={appointment.timeLabel} />
          </p>
          <div>
            {canEdit ? (
              <StatusDropdown appointment={appointment.appointment} disabled={isUpdatingStatus} onChange={onStatusChange} variant="new-layout" />
            ) : (
              <StatusBadge status={appointment.status === 'completed' ? 'completed' : 'upcoming'} />
            )}
          </div>
        </div>
        <div className="flex flex-col gap-3 border-t border-[#DCE8E0] pt-4 sm:flex-row sm:items-center sm:justify-between lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
          {/* This slot held a hardcoded "Sarah Johnson" on every appointment, labelled
              Static — and on a profile for David Johnson it read as though the care
              recipient were their own caregiver. It now shows who the appointment is
              actually assigned to, which the form asks for. */}
          <p className="flex min-w-0 items-center gap-2 text-sm text-[#1A2E22]">
            <UserIcon className="h-4 w-4 shrink-0" />
            <span className="truncate font-medium"><FieldValue value={appointment.caregiverName} /></span>
          </p>
          <Link
            href={appointmentRoutes.detail(appointment.id)}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#28A65A] bg-white px-4 text-sm font-medium text-[#1A2E22] transition hover:bg-[#F6FAF7] sm:w-auto"
          >
            View
            <ChevronRightIcon />
          </Link>
        </div>
      </div>
    </article>
  );
}

function PreviousVisitRow({ visit, onReschedule }: { visit: PreviousVisitItem; onReschedule: (appointment: Appointment) => void }) {
  return (
    <div className="grid min-h-[72px] gap-4 border-t border-[#DCE8E0] py-4 text-sm text-[#1A2E22] md:grid-cols-[190px_minmax(220px,1fr)] xl:grid-cols-[190px_minmax(220px,1fr)_190px_95px_120px] xl:items-center xl:py-0">
      <p className="flex items-center gap-3 font-medium">
        <CalendarIcon className="h-5 w-5" />
        <FieldValue value={visit.dateLabel} />
      </p>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#EEF8F1] text-[#078834]">
          <UserIcon />
        </span>
        <div>
            <p className="font-bold"><FieldValue value={visit.doctorName} /></p>
            <p className="mt-1 text-[#8A9590]"><FieldValue value={visit.specialty} /></p>
        </div>
      </div>
      <p className="flex items-center gap-3 font-medium">
        <LocationIcon className="h-5 w-5" />
        <FieldValue value={visit.clinic} />
      </p>
      <StatusBadge status={visit.status} />
      <button
        type="button"
        onClick={() => onReschedule(visit.source)}
        className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#108135] px-3 py-2 text-xs font-semibold text-[#108135] transition hover:bg-[#F1F8F3]"
      >
        Reschedule
      </button>
    </div>
  );
}

function PreviousVisitsCard({ visits, onReschedule }: { visits: PreviousVisitItem[]; onReschedule: (appointment: Appointment) => void }) {
  return (
    <section className="overflow-hidden rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#1A2E22]">Previous Visits</h2>
        {/* This was a button with no handler. Four visits are shown here; the calendar is
            where the rest of them are. */}
        <Link href={`${appointmentRoutes.list}?tab=calendar`} className="text-sm font-medium text-[#078834] hover:underline">
          View all
        </Link>
      </div>
      <div className="mt-6">
        {visits.map((visit) => (
          <PreviousVisitRow key={visit.id} visit={visit} onReschedule={onReschedule} />
        ))}
      </div>
    </section>
  );
}

export function AppointmentsOverview({
  createHref,
  canAdd = true,
  canEdit = true,
  appointments = [],
  isLoading = false,
  isError = false,
}: {
  createHref?: string;
  canAdd?: boolean;
  canEdit?: boolean;
  appointments?: Appointment[];
  isLoading?: boolean;
  isError?: boolean;
}) {
  const [updateAppointment] = useUpdateAppointmentMutation();
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);
  const [reschedulingAppointment, setReschedulingAppointment] = useState<Appointment | null>(null);

  // An appointment belongs in Previous Visits once its date has passed, regardless of the
  // status anyone remembered to set. Filtering on `completed` alone left yesterday's
  // appointment sitting in Upcoming indefinitely, which is the thing being fixed here.
  const hasPassed = (appointment: Appointment) => {
    const at = new Date(appointment.appointmentDate).getTime();
    return Number.isFinite(at) && at < Date.now();
  };

  const upcomingAppointments = useMemo(
    () =>
      appointments
        .filter(
          (appointment) =>
            (appointment.status === 'upcoming' || appointment.status === 'pending') && !hasPassed(appointment),
        )
        .sort((left, right) => new Date(left.appointmentDate).getTime() - new Date(right.appointmentDate).getTime())
        .map(toOverviewAppointment),
    [appointments],
  );
  const previousVisits = useMemo(
    () =>
      appointments
        .filter((appointment) => appointment.status === 'completed' || appointment.status === 'cancelled' || hasPassed(appointment))
        .sort((left, right) => new Date(right.appointmentDate).getTime() - new Date(left.appointmentDate).getTime())
        .slice(0, 4)
        .map(toPreviousVisit),
    [appointments],
  );

  async function handleStatusChange(appointment: Appointment, status: Extract<AppointmentStatus, 'completed' | 'cancelled'>) {
    setUpdatingStatusId(appointment.id);
    try {
      await updateAppointment({ appointmentId: appointment.id, data: { status } }).unwrap();
      toast.success(`Appointment marked ${status}.`);
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not update appointment status.'));
    } finally {
      setUpdatingStatusId(null);
    }
  }

  return (
    <section className="w-full pb-10 font-body">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">Appointment</h1>
          <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">View and manage upcoming doctor appointments</p>
        </div>
        {canAdd && createHref ? (
          <Link
            href={createHref}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/15"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add appointment
          </Link>
        ) : null}
      </header>

      <div className="mt-7">
        <h2 className="text-[24px] font-bold leading-tight tracking-[-0.01em] text-[#1A2E22]">Upcoming Appointments</h2>
        <div className="mt-6">
          {isError ? <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">We could not load appointments right now.</p> : null}
          {isLoading ? <p className="rounded-xl border border-[#DCE8E0] bg-white p-4 text-sm text-[#789087]">Loading appointments...</p> : null}
          {!isLoading && !isError && upcomingAppointments.length === 0 ? <p className="rounded-xl border border-[#DCE8E0] bg-white p-6 text-sm text-[#789087]">No upcoming appointments.</p> : null}
          {!isLoading && !isError && upcomingAppointments.length ? (
            <div className="w-full space-y-3">
              {upcomingAppointments.map((appointment) => (
                <AppointmentCard
                  key={appointment.id}
                  appointment={appointment}
                  canEdit={canEdit}
                  isUpdatingStatus={updatingStatusId === appointment.id}
                  onStatusChange={handleStatusChange}
                />
              ))}
            </div>
          ) : null}
          {!isLoading && !isError && previousVisits.length ? <div className="mt-6"><PreviousVisitsCard visits={previousVisits} onReschedule={setReschedulingAppointment} /></div> : null}
        </div>
      </div>

      {reschedulingAppointment ? (
        <RescheduleDialog appointment={reschedulingAppointment} onClose={() => setReschedulingAppointment(null)} />
      ) : null}
    </section>
  );
}
