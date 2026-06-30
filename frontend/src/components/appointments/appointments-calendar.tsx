'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { appointmentRoutes } from '@/lib/routes';
import { getAppointmentErrorMessage } from '@/lib/appointments';
import { useDeleteAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment } from '@/types/appointments';

type Props = {
  appointments: Appointment[];
  profileId: string;
};

type ViewMode = 'calendar' | 'list';

type DayCell = {
  key: string;
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  appointments: Appointment[];
};

const VIEW_KEY = 'kincare-appointments-view';

function parseAppointmentLocal(value: string) {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T12:00:00`);
  }

  return new Date(trimmed);
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function monthTitle(date: Date) {
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

function timeLabel(value: string) {
  const date = parseAppointmentLocal(value);
  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function dayListLabel(value: string) {
  const date = parseAppointmentLocal(value);
  if (Number.isNaN(date.getTime())) return '-';

  return date.toLocaleString(undefined, { weekday: 'short', day: 'numeric' });
}

function monthHeading(value: string) {
  const date = parseAppointmentLocal(value);
  if (Number.isNaN(date.getTime())) return 'Unknown month';

  return date.toLocaleString(undefined, { month: 'long', year: 'numeric' }).toUpperCase();
}

function specialtyColor(specialty: string | null) {
  const normalized = (specialty ?? '').toLowerCase();
  if (normalized.includes('cardio')) return '#F2A97E';
  if (normalized.includes('ophthal') || normalized.includes('eye')) return '#89B8D4';
  if (normalized.includes('primary') || normalized.includes('gp') || normalized.includes('family')) return '#7BAE8A';
  if (normalized.includes('neuro')) return '#A89CC8';
  if (normalized.includes('dent')) return '#E8B86D';
  if (normalized.includes('lab') || normalized.includes('blood')) return '#5DCAA5';
  return '#B4B2A9';
}

function specialtyBadgeClass(specialty: string | null) {
  const normalized = (specialty ?? '').toLowerCase();
  if (normalized.includes('cardio')) return 'bg-[#FDF0E8] text-[#8b4a24]';
  if (normalized.includes('ophthal') || normalized.includes('eye')) return 'bg-[#e9f4fb] text-[#356783]';
  if (normalized.includes('primary') || normalized.includes('gp') || normalized.includes('family')) return 'bg-[#EBF4EE] text-[#2d5c3d]';
  if (normalized.includes('neuro')) return 'bg-[#f1edf8] text-[#6f628f]';
  if (normalized.includes('dent')) return 'bg-[#FDF4E3] text-[#854F0B]';
  if (normalized.includes('lab') || normalized.includes('blood')) return 'bg-[#EAF9F4] text-[#2f7f66]';
  return 'bg-[#F3EEE8] text-[#5C6D5F]';
}

function buildMonthCells(monthAnchor: Date, byDay: Map<string, Appointment[]>) {
  const year = monthAnchor.getFullYear();
  const month = monthAnchor.getMonth();
  const first = new Date(year, month, 1);
  const gridStart = new Date(year, month, 1 - first.getDay());
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  const cells: DayCell[] = [];
  for (let index = 0; index < 42; index += 1) {
    const date = new Date(gridStart);
    date.setDate(gridStart.getDate() + index);
    const key = dateKey(date);
    const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    cells.push({
      key,
      date,
      isCurrentMonth: date.getMonth() === month,
      isToday: dayStart === todayStart,
      isPast: dayStart < todayStart,
      appointments: byDay.get(key) ?? [],
    });
  }

  return cells;
}

function selectedPanelDateLabel(key: string) {
  const date = parseAppointmentLocal(key);
  if (Number.isNaN(date.getTime())) return key;

  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function AppointmentsCalendar({ appointments, profileId }: Props) {
  const [view, setView] = useState<ViewMode>('calendar');
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);
  const [deleteAppointment, deleteState] = useDeleteAppointmentMutation();

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VIEW_KEY);
      if (stored === 'calendar' || stored === 'list') setView(stored);
    } catch {
      // Storage can be unavailable in private browsing.
    }
  }, []);

  function changeView(nextView: ViewMode) {
    setView(nextView);
    try {
      window.localStorage.setItem(VIEW_KEY, nextView);
    } catch {
      // Storage persistence is a convenience, not required.
    }
  }

  async function handleDelete(appointment: Appointment) {
    if (!window.confirm('Delete this appointment? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteAppointment(appointment.id).unwrap();
      toast.success('Appointment deleted.');
      if (selectedDayKey && (byDay.get(selectedDayKey)?.length ?? 0) <= 1) {
        setSelectedDayKey(null);
      }
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not delete this appointment.'));
    }
  }

  const sorted = useMemo(
    () =>
      [...appointments].sort(
        (first, second) =>
          parseAppointmentLocal(first.appointmentDate).getTime() -
          parseAppointmentLocal(second.appointmentDate).getTime(),
      ),
    [appointments],
  );

  const byMonth = useMemo(() => {
    const output = new Map<string, Appointment[]>();
    for (const appointment of sorted) {
      const key = monthHeading(appointment.appointmentDate);
      const current = output.get(key) ?? [];
      current.push(appointment);
      output.set(key, current);
    }

    return output;
  }, [sorted]);

  const byDay = useMemo(() => {
    const output = new Map<string, Appointment[]>();
    for (const appointment of sorted) {
      const date = parseAppointmentLocal(appointment.appointmentDate);
      if (Number.isNaN(date.getTime())) continue;
      const key = dateKey(date);
      const current = output.get(key) ?? [];
      current.push(appointment);
      output.set(key, current);
    }

    return output;
  }, [sorted]);

  const cells = useMemo(() => buildMonthCells(monthDate, byDay), [byDay, monthDate]);
  const monthHasAppointments = useMemo(
    () => cells.some((cell) => cell.isCurrentMonth && cell.appointments.length > 0),
    [cells],
  );
  const selectedAppointments = selectedDayKey ? byDay.get(selectedDayKey) ?? [] : [];
  const nowIso = new Date().toISOString();
  const createHref = `${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E8E0D8] bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => changeView('calendar')}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              view === 'calendar' ? 'bg-[#7BAE8A] text-white' : 'bg-white text-[#45785A] hover:bg-[#F3EEE8]'
            }`}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => changeView('list')}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              view === 'list' ? 'bg-[#7BAE8A] text-white' : 'bg-white text-[#45785A] hover:bg-[#F3EEE8]'
            }`}
          >
            List
          </button>
        </div>

        <Link
          href={createHref}
          className="inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4A7A5C]"
        >
          Add appointment
        </Link>
      </div>

      {view === 'calendar' ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}
              className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-sm font-semibold text-[#45785A] hover:bg-[#F3EEE8]"
              aria-label="Previous month"
            >
              Prev
            </button>
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl tracking-[-0.02em] text-[#1A2E22]">
              {monthTitle(monthDate)}
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setMonthDate(new Date(now.getFullYear(), now.getMonth(), 1));
                  setSelectedDayKey(null);
                }}
                className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] hover:bg-[#F3EEE8]"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setMonthDate((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}
                className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-sm font-semibold text-[#45785A] hover:bg-[#F3EEE8]"
                aria-label="Next month"
              >
                Next
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-[#8A9A8D]">
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>

          <div className="relative mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const firstColor = cell.appointments.length > 0 ? specialtyColor(cell.appointments[0]?.specialty ?? null) : null;
              const muted = !cell.isCurrentMonth ? 'opacity-35' : cell.isPast ? 'opacity-60' : '';

              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    if (cell.appointments.length === 0) return;
                    setSelectedDayKey((current) => (current === cell.key ? null : cell.key));
                  }}
                  className={`group relative aspect-square rounded-lg border border-transparent p-1 text-left transition-all sm:p-1.5 ${
                    cell.appointments.length > 0 ? 'border-[#E8E0D8] hover:border-[#7BAE8A]/45' : ''
                  } ${cell.isToday ? 'ring-2 ring-[#7BAE8A]' : ''} ${muted}`}
                  style={{ background: firstColor ? `${firstColor}1A` : 'transparent' }}
                >
                  <span className="block text-[11px] font-semibold text-[#1A2E22] sm:text-xs">{cell.date.getDate()}</span>
                  <div className="mt-0.5 space-y-0.5 sm:space-y-1">
                    {cell.appointments.slice(0, 2).map((appointment) => {
                      const color = specialtyColor(appointment.specialty);
                      const time = timeLabel(appointment.appointmentDate);

                      return (
                        <span
                          key={appointment.id}
                          className="flex items-center gap-1 rounded px-1 py-0.5 text-[10px] text-[#1A2E22]"
                          style={{ backgroundColor: `${color}33` }}
                        >
                          <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                          <span className="hidden truncate sm:inline">
                            {(appointment.doctorName?.trim() || appointment.title).slice(0, 14)}
                            {time ? ` - ${time}` : ''}
                          </span>
                        </span>
                      );
                    })}
                    {cell.appointments.length > 2 ? (
                      <span className="block px-1 text-[10px] text-[#8A9A8D]">+{cell.appointments.length - 2} more</span>
                    ) : null}
                  </div>
                </button>
              );
            })}

            {!monthHasAppointments ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="rounded-full border border-[#E8E0D8] bg-white/90 px-4 py-2 text-sm text-[#8A9A8D]">
                  No appointments this month
                </div>
              </div>
            ) : null}
          </div>

          {selectedDayKey && selectedAppointments.length > 0 ? (
            <div className="mt-5 rounded-2xl border-y border-r border-l-4 border-[#E8E0D8] border-l-[#7BAE8A] bg-white p-4 shadow-sm">
              <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">
                {selectedPanelDateLabel(selectedDayKey)}
              </h3>
              <ul className="mt-3 space-y-3">
                {selectedAppointments.map((appointment) => {
                  const time = timeLabel(appointment.appointmentDate);

                  return (
                    <li key={appointment.id} className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3">
                      <p className="font-semibold text-[#1A2E22]">{appointment.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#5C6D5F]">
                        {appointment.doctorName?.trim() ? <span>{appointment.doctorName}</span> : null}
                        {appointment.specialty?.trim() ? (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${specialtyBadgeClass(appointment.specialty)}`}>
                            {appointment.specialty}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-[#5C6D5F]">
                        {selectedPanelDateLabel(dateKey(parseAppointmentLocal(appointment.appointmentDate)))}
                        {time ? ` - ${time}` : ''}
                      </p>
                      {appointment.location?.trim() ? <p className="mt-1 text-sm text-[#5C6D5F]">{appointment.location}</p> : null}
                      {appointment.notes?.trim() ? <p className="mt-2 line-clamp-2 text-sm text-[#5C6D5F]">{appointment.notes.trim()}</p> : null}
                      <div className="mt-2 flex items-center gap-3">
                        <Link href={appointmentRoutes.detail(appointment.id)} className="text-sm font-semibold text-[#45785A] hover:underline">
                          View details
                        </Link>
                        <Link href={appointmentRoutes.edit(appointment.id)} className="text-sm font-semibold text-[#5C6D5F] hover:text-[#1A2E22]">
                          Edit
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
        </section>
      ) : (
        <div className="space-y-8">
          {Array.from(byMonth.entries()).map(([month, items]) => (
            <section key={month}>
              <h2 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">{month}</h2>
              <ul className="mt-3 space-y-3">
                {items.map((appointment) => {
                  const isPast = appointment.appointmentDate < nowIso;

                  return (
                    <li
                      key={appointment.id}
                      id={`appointment-${appointment.id}`}
                      className={`rounded-xl border border-[#7BAE8A]/20 bg-white px-4 py-3 shadow-sm ${isPast ? 'opacity-50' : ''}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1a2e22]">
                            <span className="text-[#45785A]">{dayListLabel(appointment.appointmentDate)}</span> - {appointment.title}
                          </p>
                          <p className="mt-1 text-sm text-[#2d4a38]">
                            {appointment.doctorName?.trim()
                              ? `${appointment.doctorName} @ ${timeLabel(appointment.appointmentDate) || 'Time TBD'}`
                              : timeLabel(appointment.appointmentDate) || 'Time TBD'}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            {appointment.specialty?.trim() ? (
                              <span className={`rounded-full px-2.5 py-0.5 font-semibold ${specialtyBadgeClass(appointment.specialty)}`}>
                                {appointment.specialty}
                              </span>
                            ) : null}
                            {appointment.location?.trim() ? <span className="text-[#5c6d5f]">{appointment.location}</span> : null}
                          </div>
                          {appointment.notes?.trim() ? <p className="mt-2 text-sm text-[#5c6d5f]">{appointment.notes}</p> : null}
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={appointmentRoutes.detail(appointment.id)}
                            className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition-colors hover:bg-[#F3EEE8]"
                          >
                            View
                          </Link>
                          <Link
                            href={appointmentRoutes.edit(appointment.id)}
                            className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] transition-colors hover:bg-[#F3EEE8]"
                          >
                            Edit
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDelete(appointment)}
                            disabled={deleteState.isLoading}
                            className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] disabled:opacity-60"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
