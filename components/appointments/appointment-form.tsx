"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createAppointment } from "@/app/actions/appointment";

type Props = {
  profileId: string;
};

export function AppointmentForm({ profileId }: Props) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [doctorName, setDoctorName] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [location, setLocation] = useState("");
  const [appointmentDate, setAppointmentDate] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const successTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const result = await createAppointment({
        profileId,
        title,
        doctorName,
        specialty,
        location,
        appointmentDate,
        appointmentTime,
        notes,
      });

      if (result?.error) {
        setError(result.error);
        setSuccessMessage(null);
        return;
      }

      setError(null);
      setSuccessMessage("✓ Appointment saved to your calendar");
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
      successTimerRef.current = setTimeout(() => {
        setSuccessMessage(null);
        setTitle("");
        setDoctorName("");
        setSpecialty("");
        setLocation("");
        setAppointmentDate("");
        setAppointmentTime("");
        setNotes("");
      }, 3000);
      router.refresh();
    });
  }

  const fieldClass =
    "w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2";
  const labelClass = "mb-1 block text-sm font-medium text-[#2d4a38]";

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div
          className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      )}

      <div>
        <label className={labelClass} htmlFor="appt-title">
          Title <span className="text-[#b85a2c]">*</span>
        </label>
        <input
          id="appt-title"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          className={fieldClass}
          placeholder="e.g. Cardiology follow-up"
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="appt-doctor">
            Doctor name
          </label>
          <input
            id="appt-doctor"
            value={doctorName}
            onChange={(e) => setDoctorName(e.target.value)}
            className={fieldClass}
            placeholder="e.g. Dr. Chen"
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="appt-specialty">
            Specialty
          </label>
          <input
            id="appt-specialty"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className={fieldClass}
            placeholder="e.g. Cardiology"
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="appt-location">
          Location / address
        </label>
        <input
          id="appt-location"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          className={fieldClass}
          placeholder="Clinic or address"
        />
      </div>

      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="appt-date">
            Date <span className="text-[#b85a2c]">*</span>
          </label>
          <input
            id="appt-date"
            type="date"
            required
            value={appointmentDate}
            onChange={(e) => setAppointmentDate(e.target.value)}
            className={fieldClass}
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="appt-time">
            Time
          </label>
          <input
            id="appt-time"
            type="time"
            value={appointmentTime}
            onChange={(e) => setAppointmentTime(e.target.value)}
            className={fieldClass}
          />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="appt-notes">
          Notes
        </label>
        <textarea
          id="appt-notes"
          rows={4}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className={`${fieldClass} resize-y`}
          placeholder="Anything to remember before this visit…"
        />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#7BAE8A]/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-xs text-[#5c6d5f]">
          Keep upcoming care visits organized so everyone in the care circle can prepare.
        </p>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? (
            <span className="inline-flex items-center gap-2">
              <span
                className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden
              />
              Saving…
            </span>
          ) : (
            "Save appointment"
          )}
        </button>
      </div>
      {successMessage ? (
        <p className="mt-2 flex items-center gap-2 rounded-lg bg-[#EBF4EE] px-3 py-2 text-sm text-[#4A7A5C]">
          {successMessage}
        </p>
      ) : null}
    </form>
  );
}
