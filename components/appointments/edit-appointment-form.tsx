'use client'

import { type FormEvent, useEffect, useMemo, useState, useTransition } from 'react'
import { updateAppointment } from '@/app/actions/appointment'

type Props = {
  appointmentId: string
  profileId: string
  initialValues: {
    title: string
    doctorName: string
    specialty: string
    location: string
    appointmentDate: string
    appointmentTime: string
    notes: string
  }
}

export function EditAppointmentForm({ appointmentId, profileId, initialValues }: Props) {
  const [title, setTitle] = useState(initialValues.title)
  const [doctorName, setDoctorName] = useState(initialValues.doctorName)
  const [specialty, setSpecialty] = useState(initialValues.specialty)
  const [location, setLocation] = useState(initialValues.location)
  const [appointmentDate, setAppointmentDate] = useState(initialValues.appointmentDate)
  const [appointmentTime, setAppointmentTime] = useState(initialValues.appointmentTime)
  const [notes, setNotes] = useState(initialValues.notes)
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const initialSnapshot = useMemo(() => JSON.stringify(initialValues), [initialValues])
  const currentSnapshot = useMemo(
    () => JSON.stringify({ title, doctorName, specialty, location, appointmentDate, appointmentTime, notes }),
    [title, doctorName, specialty, location, appointmentDate, appointmentTime, notes],
  )
  const hasUnsavedChanges = initialSnapshot !== currentSnapshot

  useEffect(() => {
    if (!hasUnsavedChanges || isPending) return
    const beforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = '' }
    const clickCapture = (e: MouseEvent) => {
      const anchor = (e.target as HTMLElement)?.closest('a')
      if (!anchor) return
      const href = anchor.getAttribute('href')
      if (!href || href.startsWith('#')) return
      if (!(href.startsWith('/') || href.startsWith(window.location.origin))) return
      if (!window.confirm('You have unsaved changes. Leave this page anyway?')) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('beforeunload', beforeUnload)
    window.addEventListener('click', clickCapture, true)
    return () => {
      window.removeEventListener('beforeunload', beforeUnload)
      window.removeEventListener('click', clickCapture, true)
    }
  }, [hasUnsavedChanges, isPending])

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    startTransition(async () => {
      const result = await updateAppointment({
        appointmentId,
        profileId,
        title,
        doctorName,
        specialty,
        location,
        appointmentDate,
        appointmentTime,
        notes,
      })
      if (result?.error) setError(result.error)
    })
  }

  const inputClass = 'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {error ? (
        <div className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]" role="alert">
          {error}
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor="appt-title">Title <span className="text-[#b85a2c]">*</span></label>
        <input id="appt-title" required value={title} onChange={(e) => setTitle(e.target.value)} className={inputClass} placeholder="e.g. Cardiology follow-up" disabled={isPending} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="appt-doctor">Doctor name</label>
          <input id="appt-doctor" value={doctorName} onChange={(e) => setDoctorName(e.target.value)} className={inputClass} placeholder="e.g. Dr. Sarah Chen" disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="appt-specialty">Specialty</label>
          <input id="appt-specialty" value={specialty} onChange={(e) => setSpecialty(e.target.value)} className={inputClass} placeholder="e.g. Cardiology" disabled={isPending} />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="appt-location">Location</label>
        <input id="appt-location" value={location} onChange={(e) => setLocation(e.target.value)} className={inputClass} placeholder="e.g. 123 Main St or Telehealth" disabled={isPending} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="appt-date">Date <span className="text-[#b85a2c]">*</span></label>
          <input id="appt-date" type="date" required value={appointmentDate} onChange={(e) => setAppointmentDate(e.target.value)} className={inputClass} disabled={isPending} />
        </div>
        <div>
          <label className={labelClass} htmlFor="appt-time">Time</label>
          <input id="appt-time" type="time" value={appointmentTime} onChange={(e) => setAppointmentTime(e.target.value)} className={inputClass} disabled={isPending} />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="appt-notes">Notes</label>
        <textarea id="appt-notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} placeholder="Preparation notes, questions to ask, follow-up items..." disabled={isPending} />
      </div>

      <div className="flex flex-col gap-3 border-t border-[#7BAE8A]/20 pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#5c6d5f]">Changes are saved securely and reflected across KinCare.</p>
          {hasUnsavedChanges && !isPending ? (
            <p className="mt-1 text-xs font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6a9e7a] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? 'Saving...' : 'Update appointment'}
        </button>
      </div>
    </form>
  )
}
