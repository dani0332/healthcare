'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { getAppointmentErrorMessage } from '@/lib/appointments';
import { appointmentRoutes } from '@/lib/routes';
import { useDeleteAppointmentMutation, useUpdateAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment, AppointmentStatus } from '@/types/appointments';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { downloadAppointmentsCalendar } from '@/lib/calendar';

type Props = { appointments: Appointment[]; canEdit?: boolean };
type StatusFilter = 'all' | AppointmentStatus;

const PAGE_SIZE = 15;
const statusOptions: Array<{ value: AppointmentStatus; label: string }> = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'pending', label: 'Pending' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const statusClasses: Record<AppointmentStatus, string> = {
  upcoming: 'border-[#7BAE8A]/35 bg-[#EBF4EE] text-[#2D6A4F]',
  pending: 'border-[#E8D3B0] bg-[#FDF4E3] text-[#854F0B]',
  completed: 'border-[#D9D2EA] bg-[#F0EEF8] text-[#4A3D7A]',
  cancelled: 'border-[#E8E0D8] bg-[#F3EEE8] text-[#8A6D66]',
};

function appointmentDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? { date: 'Unknown', time: 'Time TBD' }
    : {
        date: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
        time: date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }),
      };
}

export function AppointmentsTable({ appointments, canEdit = true }: Props) {
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [page, setPage] = useState(1);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [updateAppointment] = useUpdateAppointmentMutation();
  const [deleteAppointment, deleteState] = useDeleteAppointmentMutation();

  const filtered = useMemo(
    () => appointments.filter((appointment) => filter === 'all' || appointment.status === filter),
    [appointments, filter],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [filter]);
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount]);

  async function changeStatus(appointment: Appointment, status: AppointmentStatus) {
    setUpdatingId(appointment.id);
    try {
      await updateAppointment({ appointmentId: appointment.id, data: { status } }).unwrap();
      toast.success(`Appointment marked as ${status}.`);
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not update appointment status.'));
    } finally {
      setUpdatingId(null);
    }
  }

  async function remove(appointment: Appointment) {
    if (!window.confirm('Delete this appointment? This action cannot be undone.')) return;
    try {
      await deleteAppointment(appointment.id).unwrap();
      toast.success('Appointment deleted.');
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not delete this appointment.'));
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {(['all', ...statusOptions.map((option) => option.value)] as StatusFilter[]).map((value) => (
          <button key={value} type="button" onClick={() => setFilter(value)} className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${filter === value ? 'border-[#7BAE8A] bg-[#7BAE8A] text-white' : 'border-[#E8E0D8] bg-white text-[#5C6D5F] hover:border-[#7BAE8A]'}`}>
            {value === 'all' ? 'All' : statusOptions.find((option) => option.value === value)?.label}
          </button>
        ))}
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] table-fixed text-left">
            <thead className="border-b border-[#E8E0D8] bg-[#F9F6F2]">
              <tr className="text-xs font-semibold uppercase tracking-[0.12em] text-[#6F7F72]">
                <th className="w-[110px] px-4 py-4">Date</th><th className="w-[80px] px-3 py-4">Time</th><th className="w-[175px] px-3 py-4">Appointment</th><th className="w-[125px] px-3 py-4">Doctor</th><th className="w-[145px] px-3 py-4">Status</th><th className="w-[125px] px-3 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EEE7DF]">
              {rows.map((appointment) => {
                const when = appointmentDate(appointment.appointmentDate);
                return (
                  <tr key={appointment.id} className="text-sm text-[#5C6D5F] transition hover:bg-[#FDFBF8]">
                    <td className="px-4 py-4 font-medium text-[#1A2E22]">{when.date}</td>
                    <td className="px-3 py-4">{when.time}</td>
                    <td className="px-3 py-4"><Link href={appointmentRoutes.detail(appointment.id)} className="block truncate font-semibold text-[#1A2E22] hover:text-[#4A7A5C] hover:underline">{appointment.title}</Link><span className="mt-1 block truncate text-xs text-[#8A9A8D]">{appointment.specialty || appointment.location || 'General visit'}</span></td>
                    <td className="px-3 py-4"><span className="block truncate">{appointment.doctorName || 'Not set'}</span></td>
                    <td className="px-3 py-4">
                      <select aria-label={`Status for ${appointment.title}`} value={appointment.status} disabled={!canEdit || updatingId === appointment.id} onChange={(event) => void changeStatus(appointment, event.target.value as AppointmentStatus)} className={`w-full rounded-full border px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-[#7BAE8A]/30 disabled:opacity-60 ${statusClasses[appointment.status]}`}>
                        {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                      </select>
                    </td>
                    <td className="px-3 py-4"><TableActionsMenu label={`Actions for ${appointment.title}`} items={canEdit ? [{ label: 'View appointment', href: appointmentRoutes.detail(appointment.id) }, { label: 'Add to external calendar (.ics)', onSelect: () => downloadAppointmentsCalendar([appointment], appointment.title) }, { label: 'Edit', href: appointmentRoutes.edit(appointment.id) }, { label: 'Delete', onSelect: () => remove(appointment), disabled: deleteState.isLoading, destructive: true }] : [{ label: 'View appointment', href: appointmentRoutes.detail(appointment.id) }, { label: 'Add to external calendar (.ics)', onSelect: () => downloadAppointmentsCalendar([appointment], appointment.title) }]} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E0D8] px-5 py-4 text-sm text-[#5C6D5F]">
          <span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}-{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
          {pageCount > 1 ? <div className="flex gap-2"><button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-full border border-[#E8E0D8] px-4 py-1.5 font-semibold disabled:opacity-40">Previous</button><button type="button" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-[#E8E0D8] px-4 py-1.5 font-semibold disabled:opacity-40">Next</button></div> : null}
        </div>
      </div>
    </div>
  );
}
