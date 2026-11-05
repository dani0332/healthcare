'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { formatAppointmentMeta, formatAppointmentWhen, getAppointmentErrorMessage, getAppointmentTimingLabel } from '@/lib/appointments';
import { formatDisplayDate } from '@/lib/date';
import { appointmentRoutes, contactRoutes } from '@/lib/routes';
import { useDeleteAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment, AppointmentContact } from '@/types/appointments';

const statusLabel = {
  upcoming: 'Upcoming',
  pending: 'Pending',
  completed: 'Completed',
  cancelled: 'Cancelled',
} as const;

const statusClass = {
  upcoming: 'border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]',
  pending: 'border border-[#F2A97E]/60 bg-[#FFF5EE] text-[#8B4A24]',
  completed: 'border border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]',
  cancelled: 'border border-[#E4B4AD] bg-[#FDF4F2] text-[#9B4336]',
} as const;

type Props = {
  appointment: Appointment;
};

function CalendarIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M8 3v4M16 3v4M4 10h16" strokeLinecap="round" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 7.5V12l3 2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function LocationIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M12 21s7-5.1 7-11a7 7 0 1 0-14 0c0 5.9 7 11 7 11Z" />
      <circle cx="12" cy="10" r="2.4" />
    </svg>
  );
}

function InfoItem({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-lg border border-[#E1EAE5] bg-[#FBFDFC] p-4">
      <span className="mt-0.5 shrink-0 text-[#078834]">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#789087]">{label}</p>
        <p className="mt-1 break-words text-sm font-semibold text-[#1A2E22]">{value}</p>
      </div>
    </div>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-b border-[#E7ECE9] pb-4 last:border-0 last:pb-0">
      <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#789087]">{label}</p>
      <p className="mt-1 text-sm font-semibold text-[#1A2E22]">{value}</p>
    </div>
  );
}

/**
 * The attached contact, with the phone number as a link.
 *
 * Reaching this contact is the reason it is on the appointment at all, so the number is
 * dialable from the page rather than something to copy out of it.
 */
function ContactCard({ contact }: { contact: AppointmentContact }) {
  const subtitle = [contact.title, contact.organization].map((part) => part?.trim()).filter(Boolean).join(' · ');

  return (
    <div className="rounded-lg border border-[#E1EAE5] bg-[#FBFDFC] p-4">
      <p className="text-sm font-semibold text-[#1A2E22]">{contact.name}</p>
      {subtitle ? <p className="mt-0.5 text-sm text-[#748A80]">{subtitle}</p> : null}
      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        {contact.phone ? (
          <a href={`tel:${contact.phone.replace(/\s+/g, '')}`} className="font-semibold text-[#078834] hover:underline">
            {contact.phone}
          </a>
        ) : null}
        {contact.email ? (
          <a href={`mailto:${contact.email}`} className="font-semibold text-[#078834] hover:underline">
            {contact.email}
          </a>
        ) : null}
      </div>
    </div>
  );
}

export function AppointmentDetailView({ appointment }: Props) {
  const router = useRouter();
  const [deleteAppointment, deleteState] = useDeleteAppointmentMutation();

  async function handleDeleteAppointment() {
    if (!window.confirm('Delete this appointment? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteAppointment(appointment.id).unwrap();
      toast.success('Appointment deleted.');
      router.push(appointmentRoutes.list);
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not delete this appointment.'));
    }
  }

  const doctorName = appointment.doctorName?.trim() || 'Doctor not listed';
  const specialty = appointment.specialty?.trim() || 'Specialty not listed';
  const location = appointment.location?.trim() || 'Location not listed';
  const profileName = appointment.profileName?.trim() || 'Current care profile';
  const notes = appointment.notes?.trim() || 'No appointment notes recorded yet.';

  return (
    <div className="w-full space-y-6 pb-10 font-body">
      <Link href={appointmentRoutes.list} className="inline-flex items-center gap-2 text-sm font-semibold text-[#078834] transition hover:underline">
        <span aria-hidden>←</span>
        Back to appointments
      </Link>

      <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#078834]">Appointment details</p>
            <h1 className="mt-2 text-[30px] font-bold leading-tight tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">{appointment.title}</h1>
            <p className="mt-2 text-base text-[#748A80]">{doctorName} <span aria-hidden>·</span> {specialty}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-semibold ${statusClass[appointment.status]}`}>
              {statusLabel[appointment.status]}
            </span>
            <span className="inline-flex h-8 items-center rounded-md border border-[#CFE4D5] bg-[#F5FAF6] px-3 text-xs font-semibold text-[#315C42]">
              {getAppointmentTimingLabel(appointment.appointmentDate)}
            </span>
          </div>
        </div>

        <div className="mt-6 grid gap-3 border-t border-[#DCE8E0] pt-6 md:grid-cols-3">
          <InfoItem icon={<CalendarIcon />} label="Date & time" value={formatAppointmentWhen(appointment.appointmentDate)} />
          <InfoItem icon={<LocationIcon />} label="Location" value={location} />
          <InfoItem icon={<ClockIcon />} label="Care profile" value={profileName} />
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
        <div className="space-y-6">
          <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#1A2E22]">Visit details</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <DetailItem label="Doctor" value={doctorName} />
              <DetailItem label="Specialty" value={specialty} />
              <DetailItem label="Location" value={location} />
              <DetailItem label="Reminder" value={appointment.reminderSent ? 'Sent' : 'Pending'} />
            </div>
          </section>

          <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#1A2E22]">Who is going</h2>
            <div className="mt-5">
              {appointment.assignedMember ? (
                <>
                  <p className="text-sm font-semibold text-[#1A2E22]">{appointment.assignedMember.name}</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">{appointment.assignedMember.email}</p>
                </>
              ) : (
                <p className="text-sm leading-7 text-[#5C6D5F]">Nobody from the care circle is assigned to this appointment yet.</p>
              )}
            </div>
          </section>

          {/* Only when one is attached. Appointments are assigned to a care circle member
              now, and a clinic contact is older data rather than something new gets. */}
          {appointment.contact ? (
            <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-lg font-bold text-[#1A2E22]">Contact</h2>
                <Link href={contactRoutes.list} className="text-sm font-semibold text-[#078834] transition hover:underline">
                  All contacts
                </Link>
              </div>
              <div className="mt-5">
                <ContactCard contact={appointment.contact} />
              </div>
            </section>
          ) : null}

          <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#1A2E22]">Preparation notes</h2>
            <div className="mt-5 rounded-lg border border-[#E1EAE5] bg-[#FBFDFC] p-4">
              <p className="whitespace-pre-line text-sm leading-7 text-[#5C6D5F]">{notes}</p>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#1A2E22]">Appointment summary</h2>
            <div className="mt-5 space-y-4">
              <DetailItem label="Overview" value={formatAppointmentMeta(appointment)} />
              <DetailItem label="Last updated" value={formatDisplayDate(appointment.updatedAt)} />
            </div>
          </section>

          <section className="rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#1A2E22]">Actions</h2>
            <div className="mt-5 space-y-3">
              <Link href={appointmentRoutes.edit(appointment.id)} className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-[#0B8738] px-4 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-4 focus:ring-[#0B8738]/15">
                Edit appointment
              </Link>
            </div>
          </section>

          <section className="rounded-xl border border-[#F0C6C0] bg-[#FFF8F6] p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#8F3C32]">Remove appointment</h2>
            <p className="mt-2 text-sm leading-6 text-[#7A3D32]">Delete only if this appointment should be removed from the care record.</p>
            <button type="button" onClick={handleDeleteAppointment} disabled={deleteState.isLoading} className="mt-4 inline-flex h-11 w-full items-center justify-center rounded-lg border border-[#C45C4A]/40 bg-white px-4 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FFF1ED] disabled:cursor-not-allowed disabled:opacity-60">
              {deleteState.isLoading ? 'Deleting...' : 'Delete appointment'}
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}
