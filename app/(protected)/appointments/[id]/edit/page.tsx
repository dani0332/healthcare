import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { EditAppointmentForm } from '@/components/appointments/edit-appointment-form'

type Props = {
  params: Promise<{ id: string }>
}

type AppointmentRow = {
  id: string
  profile_id: string
  title: string
  doctor_name: string | null
  specialty: string | null
  location: string | null
  appointment_date: string
  notes: string | null
}

export default async function EditAppointmentPage({ params }: Props) {
  const { id } = await params
  const appointmentId = id?.trim()
  if (!appointmentId) notFound()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: appt, error: apptErr } = await supabase
    .from('appointments')
    .select('id, profile_id, title, doctor_name, specialty, location, appointment_date, notes')
    .eq('id', appointmentId)
    .single()

  if (apptErr || !appt) notFound()
  const a = appt as AppointmentRow

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id, owner_id, full_name')
    .eq('id', a.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) redirect('/dashboard')

  const elderName = (profile.full_name as string)?.trim() || 'Care profile'

  // Parse date and time from appointment_date timestamp
  const apptDate = new Date(a.appointment_date)
  const pad = (n: number) => String(n).padStart(2, '0')
  const dateStr = `${apptDate.getFullYear()}-${pad(apptDate.getMonth() + 1)}-${pad(apptDate.getDate())}`
  const timeStr = `${pad(apptDate.getHours())}:${pad(apptDate.getMinutes())}`

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-2xl px-4 sm:px-6">
        <Link
          href={`/appointments?profileId=${encodeURIComponent(a.profile_id)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] transition-colors hover:text-[#1A2E22]"
        >
          ← Back to appointments
        </Link>

        <header className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
          <h1 className="font-display mt-2 text-3xl tracking-[-0.02em] text-[#1A2E22]">Edit Appointment</h1>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            Updating <span className="font-semibold text-[#1A2E22]">{a.title}</span> for {elderName}.
          </p>
        </header>

        <section className="mt-5 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <EditAppointmentForm
            appointmentId={a.id}
            profileId={a.profile_id}
            initialValues={{
              title: a.title ?? '',
              doctorName: a.doctor_name ?? '',
              specialty: a.specialty ?? '',
              location: a.location ?? '',
              appointmentDate: dateStr,
              appointmentTime: timeStr,
              notes: a.notes ?? '',
            }}
          />
        </section>
      </div>
    </main>
  )
}
