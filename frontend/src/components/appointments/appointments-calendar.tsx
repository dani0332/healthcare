'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { appointmentRoutes, billRoutes } from '@/lib/routes';
import { downloadAppointmentsCalendar } from '@/lib/calendar';
import { useGetBillsQuery } from '@/store/api/billsApi';
import type { Appointment, AppointmentStatus } from '@/types/appointments';
import type { BillRecord } from '@/types/bills';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const statusDot: Record<AppointmentStatus, string> = {
  upcoming: 'bg-[#0B8738]',
  pending: 'bg-[#E8A33D]',
  completed: 'bg-[#8A9590]',
  cancelled: 'bg-[#C0392B]',
};

/**
 * A date key in the viewer's own timezone.
 *
 * Deliberately not `toISOString().slice(0, 10)`: an appointment at 7pm local time in a zone
 * behind UTC is already the next day in UTC, so a UTC key files it on the wrong square —
 * and the one it lands on is the day after the person is expecting it.
 */
function dayKey(value: Date) {
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

function startOfMonth(value: Date) {
  return new Date(value.getFullYear(), value.getMonth(), 1);
}

/**
 * The six-week window a month grid draws: from the Sunday on or before the 1st, to the
 * Saturday on or after the last day. Always 42 squares, so the grid does not change height
 * between months and the surrounding page does not jump when you page through it.
 */
function monthGrid(month: Date) {
  const first = startOfMonth(month);
  const start = new Date(first);
  start.setDate(start.getDate() - start.getDay());

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function formatTime(appointment: Appointment) {
  if (appointment.appointmentTime) {
    const [hours, minutes] = appointment.appointmentTime.split(':').map(Number);
    const time = new Date(2000, 0, 1, hours, minutes);
    if (!Number.isNaN(time.getTime())) {
      return time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    }
  }

  const date = new Date(appointment.appointmentDate);
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/**
 * Appointments on a month grid.
 *
 * A list answers "what is next"; a calendar answers "which days are already busy", which is
 * the question when booking around a week of care. The .ics export remains alongside it —
 * that puts appointments in someone's own calendar app, which is a different job from
 * seeing the month inside Welluna.
 */
export function AppointmentsCalendar({
  appointments,
  profileId,
  canAdd,
  isLoading = false,
  isError = false,
}: {
  appointments: Appointment[];
  profileId: string;
  canAdd: boolean;
  isLoading?: boolean;
  isError?: boolean;
}) {
  const today = useMemo(() => new Date(), []);
  const [visibleMonth, setVisibleMonth] = useState(() => startOfMonth(new Date()));
  const [selectedKey, setSelectedKey] = useState<string>(() => dayKey(new Date()));

  // Bills are a separate layer rather than being merged into the appointment list: they are
  // not visits, they have no time of day, and a caregiver scanning for "which days are
  // already busy" should be able to turn them off.
  const [showBills, setShowBills] = useState(true);
  const { data: bills } = useGetBillsQuery(profileId ? { profileId } : undefined, { skip: !profileId });

  const billsByDay = useMemo(() => {
    const map = new Map<string, BillRecord[]>();
    if (!showBills) return map;

    (bills ?? []).forEach((bill) => {
      // due_date is a calendar day, so it is split rather than passed through Date, which
      // would read it as UTC midnight and land on the day before west of Greenwich.
      const [year, month, day] = bill.due_date.slice(0, 10).split('-').map(Number);
      if (!year || !month || !day) return;
      const key = dayKey(new Date(year, month - 1, day));
      map.set(key, [...(map.get(key) ?? []), bill]);
    });

    map.forEach((items) => items.sort((a, b) => a.name.localeCompare(b.name)));
    return map;
  }, [bills, showBills]);

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    appointments.forEach((appointment) => {
      const date = new Date(appointment.appointmentDate);
      if (Number.isNaN(date.getTime())) return;
      const key = dayKey(date);
      map.set(key, [...(map.get(key) ?? []), appointment]);
    });
    map.forEach((items) => items.sort((a, b) => a.appointmentDate.localeCompare(b.appointmentDate)));
    return map;
  }, [appointments]);

  const days = useMemo(() => monthGrid(visibleMonth), [visibleMonth]);
  const todayKey = dayKey(today);
  const selectedAppointments = byDay.get(selectedKey) ?? [];
  const selectedBills = billsByDay.get(selectedKey) ?? [];

  const monthLabel = visibleMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

  const shiftMonth = (delta: number) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  };

  const selectedLabel = useMemo(() => {
    const [year, month, day] = selectedKey.split('-').map(Number);
    const date = new Date(year, (month ?? 1) - 1, day ?? 1);
    return Number.isNaN(date.getTime())
      ? selectedKey
      : date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  }, [selectedKey]);

  if (isError) {
    return (
      <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
        We could not load appointments right now.
      </p>
    );
  }

  return (
    <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#1A2E22] transition hover:bg-[#F6FAF7]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="m14 6-6 6 6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h2 className="min-w-[11rem] text-center text-lg font-bold text-[#1A2E22]">{monthLabel}</h2>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DCE8E0] text-[#1A2E22] transition hover:bg-[#F6FAF7]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
              <path d="m10 6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setVisibleMonth(startOfMonth(new Date()));
              setSelectedKey(dayKey(new Date()));
            }}
            className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#F6FAF7]"
          >
            Today
          </button>
          {bills?.length ? (
            <button
              type="button"
              onClick={() => setShowBills((value) => !value)}
              aria-pressed={showBills}
              className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border px-4 text-sm font-semibold transition ${
                showBills
                  ? 'border-[#E0A64A] bg-[#FFF8EC] text-[#8A6224]'
                  : 'border-[#DCE8E0] bg-white text-[#5C6D5F] hover:bg-[#F6FAF7]'
              }`}
            >
              <span className="h-2 w-2 rounded-full bg-[#E0A64A]" aria-hidden />
              Bill due dates
            </button>
          ) : null}
          {appointments.length ? (
            <button
              type="button"
              onClick={() => downloadAppointmentsCalendar(appointments, 'Welluna-appointments')}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#28A65A] bg-white px-4 text-sm font-semibold text-[#078834] transition hover:bg-[#F6FAF7]"
            >
              Export (.ics)
            </button>
          ) : null}
          {canAdd ? (
            <Link
              href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`}
              className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-4 text-sm font-semibold text-white transition hover:bg-[#08712F]"
            >
              Add appointment
            </Link>
          ) : null}
        </div>
      </div>

      {isLoading ? <p className="mt-5 text-sm text-[#789087]">Loading appointments...</p> : null}

      <div className="mt-5 grid grid-cols-7 gap-px overflow-hidden rounded-lg border border-[#DCE8E0] bg-[#DCE8E0]">
        {WEEKDAYS.map((weekday) => (
          <div key={weekday} className="bg-[#F1F8F3] px-1 py-2 text-center text-[11px] font-bold uppercase tracking-[0.06em] text-[#5C6D5F]">
            <span className="hidden sm:inline">{weekday}</span>
            <span className="sm:hidden">{weekday.charAt(0)}</span>
          </div>
        ))}

        {days.map((date) => {
          const key = dayKey(date);
          const inMonth = date.getMonth() === visibleMonth.getMonth();
          const dayAppointments = byDay.get(key) ?? [];
          const isToday = key === todayKey;
          const isSelected = key === selectedKey;

          return (
            <button
              key={key}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}, ${dayAppointments.length} appointment${dayAppointments.length === 1 ? '' : 's'}`}
              onClick={() => setSelectedKey(key)}
              className={`min-h-[84px] p-1.5 text-left align-top transition sm:min-h-[104px] sm:p-2 ${
                isSelected ? 'bg-[#EBF4EE]' : inMonth ? 'bg-white hover:bg-[#F8FAF8]' : 'bg-[#FBFCFB]'
              }`}
            >
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  isToday
                    ? 'bg-[#0B8738] text-white'
                    : inMonth
                      ? 'text-[#1A2E22]'
                      : 'text-[#B0BAB4]'
                }`}
              >
                {date.getDate()}
              </span>

              {/* Two entries at most on the square; the rest are counted. A day with five
                  visits would otherwise make its row taller than the others. */}
              <span className="mt-1 block space-y-1">
                {dayAppointments.slice(0, 2).map((appointment) => (
                  <span key={appointment.id} className="flex items-center gap-1 text-[10px] leading-4 text-[#1A2E22]">
                    <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${statusDot[appointment.status]}`} aria-hidden />
                    <span className="truncate">{appointment.title}</span>
                  </span>
                ))}
                {dayAppointments.length > 2 ? (
                  <span className="block text-[10px] font-semibold text-[#078834]">
                    +{dayAppointments.length - 2} more
                  </span>
                ) : null}
                {(billsByDay.get(key) ?? []).slice(0, 1).map((bill) => (
                  <span key={bill.id} className="flex items-center gap-1 text-[10px] leading-4 text-[#8A6224]">
                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#E0A64A]" aria-hidden />
                    <span className="truncate">{bill.name}</span>
                  </span>
                ))}
                {(billsByDay.get(key)?.length ?? 0) > 1 ? (
                  <span className="block text-[10px] font-semibold text-[#8A6224]">
                    +{(billsByDay.get(key)?.length ?? 0) - 1} more due
                  </span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6">
        <h3 className="text-base font-bold text-[#1A2E22]">{selectedLabel}</h3>
        {selectedAppointments.length ? (
          <ul className="mt-3 space-y-2">
            {selectedAppointments.map((appointment) => (
              <li key={appointment.id}>
                <Link
                  href={appointmentRoutes.detail(appointment.id)}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 transition hover:bg-[#F8FAF8]"
                >
                  <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${statusDot[appointment.status]}`} aria-hidden />
                  <span className="w-20 shrink-0 text-sm font-semibold text-[#078834]">{formatTime(appointment)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[#1A2E22]">{appointment.title}</span>
                    <span className="block truncate text-xs text-[#5C6D5F]">
                      {[appointment.doctorName, appointment.location].filter(Boolean).join(' · ') || 'No details recorded'}
                    </span>
                  </span>
                  <span className="text-xs font-semibold capitalize text-[#5C6D5F]">{appointment.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : selectedBills.length === 0 ? (
          <p className="mt-3 rounded-lg border border-dashed border-[#DCE8E0] bg-[#FBFDFC] px-4 py-6 text-center text-sm text-[#789087]">
            Nothing scheduled on this day.
          </p>
        ) : null}

        {selectedBills.length ? (
          <ul className="mt-3 space-y-2">
            {selectedBills.map((bill) => (
              <li key={bill.id}>
                <Link
                  href={billRoutes.list}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-[#F0DFC0] bg-[#FFFCF6] px-4 py-3 transition hover:bg-[#FFF8EC]"
                >
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#E0A64A]" aria-hidden />
                  <span className="w-20 shrink-0 text-xs font-semibold uppercase tracking-wide text-[#8A6224]">Bill due</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-[#1A2E22]">{bill.name}</span>
                    <span className="block truncate text-xs text-[#5C6D5F]">
                      {bill.amount === null
                        ? 'Amount not recorded'
                        : new Intl.NumberFormat(undefined, { style: 'currency', currency: 'USD' }).format(bill.amount)}
                    </span>
                  </span>
                  <span className="text-xs font-semibold capitalize text-[#5C6D5F]">{bill.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
