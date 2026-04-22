"use client";

import { deleteAppointment } from "@/app/actions/appointment";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

export type AppointmentCalendarRow = {
  id: string;
  title: string;
  doctor_name: string | null;
  specialty: string | null;
  location: string | null;
  appointment_date: string;
  notes: string | null;
};

type Props = {
  appointments: AppointmentCalendarRow[];
  profileId: string;
};

type ViewMode = "calendar" | "list";

const VIEW_KEY = "kincare-appointments-view";

function parseAppointmentLocal(value: string) {
  const trimmed = value.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T12:00:00`);
  }
  return new Date(trimmed);
}

function dateKey(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function monthTitle(d: Date) {
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function timeLabel(value: string) {
  const d = parseAppointmentLocal(value);
  if (Number.isNaN(d.getTime())) return "";
  const hasTime = /T\d{2}:\d{2}/.test(value);
  if (!hasTime) return "";
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}

function dayListLabel(value: string) {
  const d = parseAppointmentLocal(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, { weekday: "short", day: "numeric" });
}

function monthHeading(value: string) {
  const d = parseAppointmentLocal(value);
  if (Number.isNaN(d.getTime())) return "Unknown month";
  return d.toLocaleString(undefined, { month: "long", year: "numeric" }).toUpperCase();
}

function specialtyColor(specialty: string | null) {
  const s = (specialty ?? "").toLowerCase();
  if (s.includes("cardio")) return "#F2A97E";
  if (s.includes("ophthal") || s.includes("eye")) return "#89B8D4";
  if (s.includes("primary") || s.includes("gp") || s.includes("family")) return "#7BAE8A";
  if (s.includes("neuro")) return "#A89CC8";
  if (s.includes("dent")) return "#E8B86D";
  if (s.includes("lab") || s.includes("blood")) return "#5DCAA5";
  return "#B4B2A9";
}

function specialtyBadgeClass(specialty: string | null) {
  const s = (specialty ?? "").toLowerCase();
  if (s.includes("cardio")) return "bg-[#FDF0E8] text-[#8b4a24]";
  if (s.includes("ophthal") || s.includes("eye")) return "bg-[#e9f4fb] text-[#356783]";
  if (s.includes("primary") || s.includes("gp") || s.includes("family")) return "bg-[#EBF4EE] text-[#2d5c3d]";
  if (s.includes("neuro")) return "bg-[#f1edf8] text-[#6f628f]";
  if (s.includes("dent")) return "bg-[#FDF4E3] text-[#854F0B]";
  if (s.includes("lab") || s.includes("blood")) return "bg-[#EAF9F4] text-[#2f7f66]";
  return "bg-[#F3EEE8] text-[#5C6D5F]";
}

type DayCell = {
  key: string;
  date: Date;
  isCurrentMonth: boolean;
  isToday: boolean;
  isPast: boolean;
  appts: AppointmentCalendarRow[];
};

function buildMonthCells(monthAnchor: Date, byDay: Map<string, AppointmentCalendarRow[]>) {
  const year = monthAnchor.getFullYear();
  const month = monthAnchor.getMonth();
  const first = new Date(year, month, 1);
  const firstDow = first.getDay();
  const gridStart = new Date(year, month, 1 - firstDow);
  const today = new Date();
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();

  const cells: DayCell[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    const key = dateKey(d);
    const dayStart = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    cells.push({
      key,
      date: d,
      isCurrentMonth: d.getMonth() === month,
      isToday: dayStart === todayStart,
      isPast: dayStart < todayStart,
      appts: byDay.get(key) ?? [],
    });
  }
  return cells;
}

function selectedPanelDateLabel(key: string) {
  const d = parseAppointmentLocal(key);
  if (Number.isNaN(d.getTime())) return key;
  return d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
}

export function AppointmentsCalendar({ appointments, profileId }: Props) {
  const [view, setView] = useState<ViewMode>("calendar");
  const [monthDate, setMonthDate] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(VIEW_KEY);
      if (stored === "calendar" || stored === "list") setView(stored);
    } catch {
      /* noop */
    }
  }, []);

  function changeView(next: ViewMode) {
    setView(next);
    try {
      window.localStorage.setItem(VIEW_KEY, next);
    } catch {
      /* noop */
    }
  }

  const sorted = useMemo(
    () =>
      [...appointments].sort(
        (a, b) =>
          parseAppointmentLocal(a.appointment_date).getTime() -
          parseAppointmentLocal(b.appointment_date).getTime(),
      ),
    [appointments],
  );

  const byMonth = useMemo(() => {
    const out = new Map<string, AppointmentCalendarRow[]>();
    for (const appt of sorted) {
      const key = monthHeading(appt.appointment_date);
      const cur = out.get(key) ?? [];
      cur.push(appt);
      out.set(key, cur);
    }
    return out;
  }, [sorted]);

  const byDay = useMemo(() => {
    const out = new Map<string, AppointmentCalendarRow[]>();
    for (const appt of sorted) {
      const d = parseAppointmentLocal(appt.appointment_date);
      if (Number.isNaN(d.getTime())) continue;
      const key = dateKey(d);
      const cur = out.get(key) ?? [];
      cur.push(appt);
      out.set(key, cur);
    }
    return out;
  }, [sorted]);

  const cells = useMemo(() => buildMonthCells(monthDate, byDay), [monthDate, byDay]);
  const monthHasAppointments = useMemo(
    () => cells.some((c) => c.isCurrentMonth && c.appts.length > 0),
    [cells],
  );

  const selectedAppointments = selectedDayKey ? byDay.get(selectedDayKey) ?? [] : [];
  const nowIso = new Date().toISOString();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[#E8E0D8] bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => changeView("calendar")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              view === "calendar"
                ? "bg-[#7BAE8A] text-white"
                : "border border-[#7BAE8A] bg-white text-[#45785A]"
            }`}
          >
            Calendar
          </button>
          <button
            type="button"
            onClick={() => changeView("list")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              view === "list"
                ? "bg-[#7BAE8A] text-white"
                : "border border-[#7BAE8A] bg-white text-[#45785A]"
            }`}
          >
            List
          </button>
        </div>
      </div>

      {view === "calendar" ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
              }
              className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-sm font-semibold text-[#45785A] hover:bg-[#F3EEE8]"
            >
              ←
            </button>
            <h2 className="font-display text-2xl tracking-[-0.02em] text-[#1A2E22]">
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
                onClick={() =>
                  setMonthDate((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-sm font-semibold text-[#45785A] hover:bg-[#F3EEE8]"
              >
                →
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase tracking-wide text-[#8A9A8D]">
            {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>

          <div className="relative mt-1 grid grid-cols-7 gap-1">
            {cells.map((cell) => {
              const firstColor = cell.appts.length > 0 ? specialtyColor(cell.appts[0]!.specialty) : null;
              const cellBg = firstColor ? `${firstColor}1A` : "transparent";
              const muted = !cell.isCurrentMonth ? "opacity-35" : cell.isPast ? "opacity-60" : "";
              return (
                <button
                  key={cell.key}
                  type="button"
                  onClick={() => {
                    if (cell.appts.length === 0) return;
                    setSelectedDayKey((prev) => (prev === cell.key ? null : cell.key));
                  }}
                  className={`group relative aspect-square rounded-lg border border-transparent p-1 text-left transition-all sm:p-1.5 ${
                    cell.appts.length > 0 ? "border-[#E8E0D8] hover:border-[#7BAE8A]/45" : ""
                  } ${cell.isToday ? "ring-2 ring-[#7BAE8A]" : ""} ${muted}`}
                  style={{ background: cell.appts.length > 0 ? cellBg : "transparent" }}
                >
                  <span className="block text-[11px] font-semibold text-[#1A2E22] sm:text-xs">
                    {cell.date.getDate()}
                  </span>
                  <div className="mt-0.5 space-y-0.5 sm:space-y-1">
                    {cell.appts.slice(0, 2).map((appt) => {
                      const color = specialtyColor(appt.specialty);
                      const t = timeLabel(appt.appointment_date);
                      return (
                        <span
                          key={appt.id}
                          className="flex items-center gap-1 rounded px-1 py-0.5 text-[10px] text-[#1A2E22]"
                          style={{ backgroundColor: `${color}33` }}
                        >
                          <span
                            className="inline-block h-1.5 w-1.5 shrink-0 rounded-full"
                            style={{ backgroundColor: color }}
                          />
                          <span className="hidden truncate sm:inline">
                            {(appt.doctor_name?.trim() || appt.title).slice(0, 14)}
                            {t ? ` · ${t}` : ""}
                          </span>
                        </span>
                      );
                    })}
                    {cell.appts.length > 2 ? (
                      <span className="block px-1 text-[10px] text-[#8A9A8D]">+{cell.appts.length - 2} more</span>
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
            <div className="mt-5 rounded-2xl border-l-4 border-l-[#7BAE8A] border-y border-r border-[#E8E0D8] bg-white p-4 shadow-sm transition-all">
              <h3 className="font-display text-lg text-[#1A2E22]">{selectedPanelDateLabel(selectedDayKey)}</h3>
              <ul className="mt-3 space-y-3">
                {selectedAppointments.map((appt) => {
                  const t = timeLabel(appt.appointment_date);
                  return (
                    <li key={appt.id} className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3">
                      <p className="font-semibold text-[#1A2E22]">{appt.title}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-[#5C6D5F]">
                        {appt.doctor_name?.trim() ? <span>{appt.doctor_name}</span> : null}
                        {appt.specialty?.trim() ? (
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${specialtyBadgeClass(appt.specialty)}`}>
                            {appt.specialty}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-sm text-[#5C6D5F]">
                        {selectedPanelDateLabel(dateKey(parseAppointmentLocal(appt.appointment_date)))}
                        {t ? ` · ${t}` : ""}
                      </p>
                      {appt.location?.trim() ? (
                        <p className="mt-1 text-sm text-[#5C6D5F]">{appt.location}</p>
                      ) : null}
                      {appt.notes?.trim() ? (
                        <p className="mt-2 line-clamp-2 text-sm text-[#5C6D5F]">{appt.notes.trim()}</p>
                      ) : null}
                      <div className="mt-2 flex items-center gap-3">
                        <Link
                          href={`/appointments?profileId=${encodeURIComponent(profileId)}#appointment-${encodeURIComponent(appt.id)}`}
                          className="inline-flex text-sm font-semibold text-[#45785A] hover:underline"
                        >
                          View details
                        </Link>
                        <Link
                          href={`/appointments/${encodeURIComponent(appt.id)}/edit`}
                          className="text-sm font-semibold text-[#5C6D5F] hover:text-[#1A2E22] transition-colors"
                        >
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
                {items.map((appt) => {
                  const isPast = appt.appointment_date < nowIso;
                  return (
                    <li
                      key={appt.id}
                      id={`appointment-${appt.id}`}
                      className={`rounded-xl border border-[#7BAE8A]/20 bg-white px-4 py-3 shadow-sm ${isPast ? "opacity-50" : ""}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#1a2e22]">
                            <span className="text-[#45785A]">{dayListLabel(appt.appointment_date)}</span> —{" "}
                            {appt.title}
                          </p>
                          <p className="mt-1 text-sm text-[#2d4a38]">
                            {appt.doctor_name?.trim()
                              ? `${appt.doctor_name} @ ${timeLabel(appt.appointment_date) || "Time TBD"}`
                              : timeLabel(appt.appointment_date) || "Time TBD"}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                            {appt.specialty?.trim() && (
                              <span className="rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/12 px-2.5 py-0.5 font-semibold text-[#8b4a24]">
                                {appt.specialty}
                              </span>
                            )}
                            {appt.location?.trim() && <span className="text-[#5c6d5f]">{appt.location}</span>}
                          </div>
                          {appt.notes?.trim() && (
                            <p className="mt-2 text-sm text-[#5c6d5f]">{appt.notes}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/appointments/${encodeURIComponent(appt.id)}/edit`}
                            className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8] transition-colors"
                          >
                            Edit
                          </Link>
                          <form action={deleteAppointment.bind(null, appt.id)}>
                            <button
                              type="submit"
                              className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2]"
                            >
                              Delete
                            </button>
                          </form>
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

