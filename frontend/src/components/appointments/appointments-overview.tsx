import Link from 'next/link';
import { appointmentRoutes } from '@/lib/routes';
import { appointmentsOverviewData, type AppointmentOverviewItem, type PreviousVisitItem } from './appointments-overview-data';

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

function AppointmentCard({ appointment }: { appointment: AppointmentOverviewItem }) {
  return (
    <article className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
      <div className="grid gap-6 min-[1180px]:grid-cols-2">
        <div className="flex items-center gap-4">
          <DoctorAvatar name={appointment.doctorName} className={appointment.avatarClassName} />
          <div>
            <h3 className="text-base font-bold text-[#1A2E22]">{appointment.doctorName}</h3>
            <p className="mt-1 text-base font-medium text-[#078834]">{appointment.specialty}</p>
            <p className="mt-2 flex items-center gap-2 text-sm text-[#1A2E22]">
              <LocationIcon />
              {appointment.clinic}
            </p>
          </div>
        </div>

        <div className="border-t border-[#DCE8E0] pt-5 min-[1180px]:border-l min-[1180px]:border-t-0 min-[1180px]:pl-10 min-[1180px]:pt-0.5">
          <p className="flex items-center gap-3 text-sm font-medium text-[#1A2E22]">
            <CalendarIcon />
            {appointment.dateLabel}
          </p>
          <p className="mt-4 flex items-center gap-3 text-sm font-medium text-[#1A2E22]">
            <ClockIcon />
            {appointment.timeLabel}
          </p>
          <div className="mt-5">
            <StatusBadge status={appointment.status} />
          </div>
        </div>
      </div>

      <div className="mt-6 border-t border-[#DCE8E0] pt-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#EEF8F1] text-[#078834]">
              <UserIcon />
            </span>
            <div>
              <p className="text-sm font-bold text-[#1A2E22]">Assigned Caregiver</p>
              <p className="mt-1 text-sm text-[#8A9590]">{appointment.caregiverName}</p>
            </div>
          </div>
          <Link
            href={appointmentRoutes.detail(appointment.id)}
            className="flex h-12 w-full items-center justify-center gap-4 rounded-lg border border-[#28A65A] bg-white px-6 text-base font-medium text-[#1A2E22] transition hover:bg-[#F6FAF7] sm:w-auto sm:min-w-[158px]"
          >
            View Details
            <ChevronRightIcon />
          </Link>
        </div>
      </div>
    </article>
  );
}

function NextAppointmentCard() {
  const appointment = appointmentsOverviewData.nextAppointment;

  return (
    <aside className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-[#078834]">Next Appointment</h2>
      <div className="mt-8 flex items-center gap-4">
        <DoctorAvatar name={appointment.doctorName} className={appointment.avatarClassName} size="medium" />
        <div>
          <p className="text-lg font-bold text-[#1A2E22]">{appointment.doctorName}</p>
          <p className="mt-2 text-base font-medium text-[#078834]">{appointment.specialty}</p>
        </div>
      </div>

      <div className="mt-8 space-y-5 text-sm font-medium text-[#1A2E22]">
        <p className="flex items-center gap-3"><CalendarIcon className="h-5 w-5" />{appointment.dateLabel}</p>
        <p className="flex items-center gap-3"><ClockIcon className="h-5 w-5" />{appointment.timeLabel}</p>
        <p className="flex items-center gap-3"><LocationIcon className="h-5 w-5" />{appointment.clinic}</p>
      </div>

      <div className="mt-8 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#EEF8F1] text-[#078834]">
          <UserIcon />
        </span>
        <div>
          <p className="text-sm font-bold text-[#1A2E22]">Assigned Caregiver</p>
          <p className="mt-1 text-sm text-[#8A9590]">{appointment.caregiverName}</p>
        </div>
      </div>

      <div className="mt-8 space-y-3">
        <button type="button" className="h-12 w-full rounded-lg bg-[#108D3E] text-base font-bold text-white transition hover:bg-[#087E33]">
          Open Maps
        </button>
        <button type="button" className="h-12 w-full rounded-lg border border-[#28A65A] bg-white text-base font-bold text-[#078834] transition hover:bg-[#F6FAF7]">
          Call Clinic
        </button>
      </div>
    </aside>
  );
}

function ChecklistCard() {
  return (
    <aside className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-[#078834]">Appointment Checklist</h2>
      <div className="mt-6 space-y-4">
        {appointmentsOverviewData.checklist.map((item) => (
          <label key={item} className="flex items-center gap-3 text-sm font-medium text-[#1A2E22]">
            <input type="checkbox" className="h-4 w-4 rounded border-[#C7D1CB] text-[#078834] focus:ring-[#078834]/20" />
            {item}
          </label>
        ))}
      </div>
    </aside>
  );
}

function FamilyNotesCard() {
  return (
    <aside className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-[#078834]">Family Notes</h2>
      <ul className="mt-6 list-disc space-y-3 pl-5 text-sm font-medium text-[#1A2E22]">
        {appointmentsOverviewData.familyNotes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </aside>
  );
}

function PreviousVisitRow({ visit }: { visit: PreviousVisitItem }) {
  return (
    <div className="grid min-h-[72px] gap-4 border-t border-[#DCE8E0] py-4 text-sm text-[#1A2E22] md:grid-cols-[190px_minmax(220px,1fr)] xl:grid-cols-[190px_minmax(220px,1fr)_190px_95px] xl:items-center xl:py-0">
      <p className="flex items-center gap-3 font-medium">
        <CalendarIcon className="h-5 w-5" />
        {visit.dateLabel}
      </p>
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-[#EEF8F1] text-[#078834]">
          <UserIcon />
        </span>
        <div>
          <p className="font-bold">{visit.doctorName}</p>
          <p className="mt-1 text-[#8A9590]">{visit.specialty}</p>
        </div>
      </div>
      <p className="flex items-center gap-3 font-medium">
        <LocationIcon className="h-5 w-5" />
        {visit.clinic}
      </p>
      <StatusBadge status={visit.status} />
    </div>
  );
}

function PreviousVisitsCard() {
  return (
    <section className="overflow-hidden rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-[#1A2E22]">Pervious Visits</h2>
        <button type="button" className="text-sm font-medium text-[#078834]">View All</button>
      </div>
      <div className="mt-6">
        {appointmentsOverviewData.previousVisits.map((visit) => (
          <PreviousVisitRow key={visit.id} visit={visit} />
        ))}
      </div>
    </section>
  );
}

export function AppointmentsOverview({ createHref, canEdit = true }: { createHref?: string; canEdit?: boolean }) {
  return (
    <section className="w-full pb-10 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">Appointment</h1>
          <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">View and manage upcoming doctor appointments</p>
        </div>
        {canEdit && createHref ? (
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
        <div className="mt-6 space-y-3">
          {appointmentsOverviewData.upcomingAppointments.map((appointment) => (
            <AppointmentCard key={appointment.id} appointment={appointment} />
          ))}
          <PreviousVisitsCard />
        </div>
      </div>

    </section>
  );
}
