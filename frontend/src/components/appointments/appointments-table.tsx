'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { getAppointmentErrorMessage } from '@/lib/appointments';
import { appointmentRoutes } from '@/lib/routes';
import { useDeleteAppointmentMutation, useUpdateAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment, AppointmentStatus } from '@/types/appointments';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { downloadAppointmentsCalendar } from '@/lib/calendar';

type Props = {
  appointments: Appointment[];
  canEdit?: boolean;
  canDelete?: boolean;
  showFilters?: boolean;
};
type AppointmentDateFilter = 'all' | 'past' | 'upcoming';

const PAGE_SIZE = 15;
const statusUpdateOptions: Array<{ value: Extract<AppointmentStatus, 'completed' | 'cancelled'>; label: string }> = [
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];
const appointmentDateFilterOptions: Array<{ value: AppointmentDateFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'past', label: 'Past' },
  { value: 'upcoming', label: 'Upcoming' },
];

const statusClasses: Record<AppointmentStatus, string> = {
  upcoming: 'border-[#3B6B4E]/35 bg-[#EBF4EE] text-[#2D6A4F]',
  pending: 'border-[#3B6B4E]/35 bg-[#EBF4EE] text-[#2D6A4F]',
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

function statusLabel(status: AppointmentStatus) {
  if (status === 'completed') return 'Completed';
  if (status === 'cancelled') return 'Cancelled';
  return 'Select';
}

function editableStatusClass(status: AppointmentStatus) {
  return status === 'completed' || status === 'cancelled'
    ? statusClasses[status]
    : 'border-[#E8E0D8] bg-white text-[#5C6D5F]';
}

type StatusDropdownProps = {
  appointment: Appointment;
  disabled: boolean;
  onChange: (appointment: Appointment, status: Extract<AppointmentStatus, 'completed' | 'cancelled'>) => void;
  variant?: 'default' | 'new-layout';
};

export function StatusDropdown({ appointment, disabled, onChange, variant = 'default' }: StatusDropdownProps) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState<{ left: number; top: number; width: number } | null>(null);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const selectedValue = appointment.status === 'completed' || appointment.status === 'cancelled' ? appointment.status : '';
  const isNewLayout = variant === 'new-layout';

  useEffect(() => {
    if (!open) return;

    function updateMenuPosition() {
      const rect = buttonRef.current?.getBoundingClientRect();
      if (!rect) return;
      setMenuPosition({
        left: rect.left,
        top: rect.bottom + 6,
        width: rect.width,
      });
    }

    updateMenuPosition();
    window.addEventListener('resize', updateMenuPosition);
    window.addEventListener('scroll', updateMenuPosition, true);

    return () => {
      window.removeEventListener('resize', updateMenuPosition);
      window.removeEventListener('scroll', updateMenuPosition, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function handlePointerDown(event: MouseEvent) {
      const target = event.target as Node;
      if (wrapperRef.current?.contains(target)) {
        return;
      }

      if (target instanceof Element && target.closest('[data-appointment-status-menu="true"]')) {
        return;
      }

      if (wrapperRef.current) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative inline-block min-w-[132px]">
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((value) => !value)}
        className={`inline-flex min-h-[36px] w-full items-center justify-between gap-2 border px-4 py-1.5 text-left text-xs font-semibold shadow-sm outline-none transition disabled:cursor-wait disabled:opacity-70 ${
          isNewLayout
            ? 'rounded-lg border-[#DCE8E0] bg-white text-[#1A2E22] hover:border-[#108135] focus:ring-2 focus:ring-[#108135]/20'
            : `rounded-lg hover:border-[#0B8738] focus:ring-2 focus:ring-[#0B8738]/20 ${editableStatusClass(appointment.status)}`
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Update status for ${appointment.title}`}
      >
        <span>{isNewLayout && !selectedValue ? 'Mark status' : statusLabel(appointment.status)}</span>
        <svg className={`h-4 w-4 shrink-0 text-current transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open && menuPosition ? createPortal(
        <div
          data-appointment-status-menu="true"
          className="fixed z-[1000] overflow-hidden rounded-xl border border-[#D7E5DA] bg-white p-1.5 shadow-[0_14px_32px_rgba(26,46,34,0.16)]"
          role="listbox"
          style={{
            left: menuPosition.left,
            top: menuPosition.top,
            width: menuPosition.width,
          }}
        >
          {statusUpdateOptions.map((option) => {
            const selected = selectedValue === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={selected}
                onClick={() => {
                  setOpen(false);
                  onChange(appointment, option.value);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-semibold transition ${
                  selected ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'text-[#5C6D5F] hover:bg-[#F7FBF8] hover:text-[#1A2E22]'
                }`}
              >
                <span>{option.label}</span>
                {selected ? (
                  <svg className="h-4 w-4 text-[#315C42]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                    <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>,
        document.body,
      ) : null}
    </div>
  );
}

export function AppointmentsTable({ appointments, canEdit = true, canDelete = true, showFilters = false }: Props) {
  const [filter, setFilter] = useState<AppointmentDateFilter>('all');
  const [page, setPage] = useState(1);
  const [deleteAppointment, deleteState] = useDeleteAppointmentMutation();
  const [updateAppointment, updateState] = useUpdateAppointmentMutation();
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const filtered = useMemo(
    () => {
      const now = Date.now();

      return appointments.filter((appointment) => {
        const appointmentTime = new Date(appointment.appointmentDate).getTime();
        const normalizedTime = Number.isNaN(appointmentTime) ? Number.POSITIVE_INFINITY : appointmentTime;

        if (filter === 'past') return normalizedTime < now;
        if (filter === 'upcoming') return normalizedTime >= now;
        return true;
      });
    },
    [appointments, filter],
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const rows = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [filter]);
  useEffect(() => setPage((current) => Math.min(current, pageCount)), [pageCount]);

  async function remove(appointment: Appointment, scope: 'occurrence' | 'series' = 'occurrence') {
    const isSeries = scope === 'series';
    const question = isSeries
      ? 'Delete this appointment and all later ones in the series? Appointments that have already passed are kept.'
      : 'Delete this appointment? This action cannot be undone.';

    if (!window.confirm(question)) return;

    try {
      const result = await deleteAppointment({ appointmentId: appointment.id, scope }).unwrap();
      toast.success(result?.message ?? 'Appointment deleted.');
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not delete this appointment.'));
    }
  }

  async function updateStatus(appointment: Appointment, status: Extract<AppointmentStatus, 'completed' | 'cancelled'>) {
    if (appointment.status === status) {
      return;
    }

    setUpdatingStatusId(appointment.id);
    try {
      await updateAppointment({ appointmentId: appointment.id, data: { status } }).unwrap();
      toast.success('Appointment status updated.');
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not update appointment status.'));
    } finally {
      setUpdatingStatusId(null);
    }
  }

  return (
    <div>
      {showFilters ? (
        <div className="mb-4 flex flex-wrap gap-2">
          {appointmentDateFilterOptions.map((option) => (
            <button key={option.value} type="button" onClick={() => setFilter(option.value)} className={`rounded-lg border px-4 py-2 text-sm font-semibold transition ${filter === option.value ? 'border-[#0B8738] bg-[#0B8738] text-white' : 'border-[#DCE8E0] bg-white text-[#5C6D5F] hover:border-[#0B8738]'}`}>
              {option.label}
            </button>
          ))}
        </div>
      ) : null}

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
                    <td className="px-3 py-4"><Link href={appointmentRoutes.detail(appointment.id)} className="block truncate font-semibold text-[#1A2E22] hover:text-[#315C42] hover:underline">{appointment.title}</Link><span className="mt-1 block truncate text-xs text-[#8A9A8D]">{appointment.specialty || appointment.location || 'General visit'}</span></td>
                    <td className="px-3 py-4"><span className="block truncate">{appointment.doctorName || 'Not set'}</span></td>
                    <td className="px-3 py-4">
                      {canEdit ? (
                        <StatusDropdown
                          appointment={appointment}
                          disabled={updateState.isLoading && updatingStatusId === appointment.id}
                          onChange={(nextAppointment, nextStatus) => void updateStatus(nextAppointment, nextStatus)}
                        />
                      ) : (
                        <span className={`inline-flex rounded-full border px-3 py-1.5 text-xs font-semibold ${statusClasses[appointment.status]}`}>
                          {statusLabel(appointment.status)}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-4"><TableActionsMenu label={`Actions for ${appointment.title}`} items={[{ label: 'View appointment', href: appointmentRoutes.detail(appointment.id) }, { label: 'Add to external calendar (.ics)', onSelect: () => downloadAppointmentsCalendar([appointment], appointment.title) }, ...(canEdit ? [{ label: 'Edit', href: appointmentRoutes.edit(appointment.id) }] : []), ...(canDelete ? [{ label: appointment.seriesId ? 'Delete this one' : 'Delete', onSelect: () => remove(appointment), disabled: deleteState.isLoading, destructive: true }] : []), ...(canDelete && appointment.seriesId ? [{ label: 'Delete this and later', onSelect: () => remove(appointment, 'series'), disabled: deleteState.isLoading, destructive: true }] : [])]} /></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8E0D8] px-5 py-4 text-sm text-[#5C6D5F]">
          <span>Showing {filtered.length ? (page - 1) * PAGE_SIZE + 1 : 0}-{Math.min(page * PAGE_SIZE, filtered.length)} of {filtered.length}</span>
          {pageCount > 1 ? <div className="flex gap-2"><button type="button" disabled={page === 1} onClick={() => setPage((current) => current - 1)} className="rounded-lg border border-[#DCE8E0] px-4 py-1.5 font-semibold text-[#0B8738] transition hover:bg-[#F7FBF8] disabled:opacity-40">Previous</button><button type="button" disabled={page === pageCount} onClick={() => setPage((current) => current + 1)} className="rounded-lg border border-[#DCE8E0] px-4 py-1.5 font-semibold text-[#0B8738] transition hover:bg-[#F7FBF8] disabled:opacity-40">Next</button></div> : null}
        </div>
      </div>
    </div>
  );
}
