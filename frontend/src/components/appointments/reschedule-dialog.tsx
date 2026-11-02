'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useRescheduleAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment } from '@/types/appointments';

/**
 * Moves a past or cancelled appointment to a new date.
 *
 * Split into separate date and time inputs rather than one `datetime-local`: that control
 * renders inconsistently across browsers, and on several it is unusable with a keyboard.
 * Two plain inputs behave the same everywhere and are easier to read back.
 */
export function RescheduleDialog({ appointment, onClose }: { appointment: Appointment; onClose: () => void }) {
  const [reschedule, state] = useRescheduleAppointmentMutation();

  // Seeded from the existing appointment so only what is actually changing has to be typed —
  // most reschedules keep the time and move the day.
  const existing = appointment.appointmentDate ? new Date(appointment.appointmentDate) : null;
  const [date, setDate] = useState(() => (existing ? toDateInput(existing) : ''));
  const [time, setTime] = useState(() => (existing ? toTimeInput(existing) : '09:00'));
  const [reason, setReason] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (!date) {
      toast.error('Pick a new date.');
      return;
    }

    // Built from the local date and time, so the instant sent is the one the user chose in
    // their own timezone rather than whatever a UTC-parsed string would mean.
    const next = new Date(`${date}T${time || '00:00'}`);
    if (Number.isNaN(next.getTime())) {
      toast.error('That date and time is not valid.');
      return;
    }

    try {
      await reschedule({
        appointmentId: appointment.id,
        appointmentDate: next.toISOString(),
        reason: reason.trim() || undefined,
      }).unwrap();

      toast.success('Appointment rescheduled.');
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not reschedule this appointment.'));
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reschedule-title"
      onClick={onClose}
    >
      <form
        onSubmit={submit}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-[#DDE7E1] bg-white p-6 shadow-xl"
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Reschedule</p>
        <h2 id="reschedule-title" className="mt-1 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
          {appointment.title}
        </h2>
        {existing ? (
          <p className="mt-1 text-sm text-[#8A9A8D]">
            Currently {existing.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </p>
        ) : null}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="reschedule-date" className="mb-1.5 block text-sm font-medium text-[#1E2E28]">
              New date
            </label>
            <input
              id="reschedule-date"
              type="date"
              required
              value={date}
              onChange={(event) => setDate(event.target.value)}
              className="h-11 w-full rounded-lg border border-[#d8d1c9] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            />
          </div>
          <div>
            <label htmlFor="reschedule-time" className="mb-1.5 block text-sm font-medium text-[#1E2E28]">
              New time
            </label>
            <input
              id="reschedule-time"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="h-11 w-full rounded-lg border border-[#d8d1c9] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
            />
          </div>
        </div>

        <div className="mt-4">
          <label htmlFor="reschedule-reason" className="mb-1.5 block text-sm font-medium text-[#1E2E28]">
            Reason <span className="font-normal text-[#8A9A8D]">(optional)</span>
          </label>
          <input
            id="reschedule-reason"
            value={reason}
            maxLength={500}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Clinic rescheduled, doctor unavailable…"
            className="h-11 w-full rounded-lg border border-[#d8d1c9] bg-white px-3 text-sm text-[#1A2E22] outline-none focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15"
          />
          <p className="mt-1.5 text-xs text-[#8A9A8D]">Added to the appointment notes so the history explains itself later.</p>
        </div>

        <div className="mt-6 flex gap-2">
          <button
            type="submit"
            disabled={state.isLoading}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[#108135] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {state.isLoading ? 'Rescheduling…' : 'Reschedule'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7]"
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}

/** Local-date `YYYY-MM-DD`. `toISOString` would shift the day for anyone behind UTC. */
function toDateInput(value: Date) {
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function toTimeInput(value: Date) {
  return `${`${value.getHours()}`.padStart(2, '0')}:${`${value.getMinutes()}`.padStart(2, '0')}`;
}
