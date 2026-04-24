'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logAuditEvent } from '@/lib/audit-log'

export type CreateAppointmentInput = {
  profileId: string
  title: string
  doctorName: string
  specialty: string
  location: string
  appointmentDate: string
  appointmentTime: string
  notes: string
}

function buildAppointmentTimestamp(date: string, time: string) {
  const safeDate = date.trim()
  const safeTime = time.trim()

  if (!safeDate) {
    return null
  }

  const timestamp = `${safeDate}T${safeTime || '09:00'}:00`
  const parsed = new Date(timestamp)
  if (Number.isNaN(parsed.getTime())) {
    return null
  }
  return timestamp
}

export async function createAppointment(
  input: CreateAppointmentInput,
): Promise<{ error: string } | undefined> {
  if (!input.profileId?.trim()) {
    return { error: 'A care profile is required to create an appointment.' }
  }

  const title = input.title.trim()
  if (!title) {
    return { error: 'Please enter an appointment title.' }
  }

  const appointmentTimestamp = buildAppointmentTimestamp(
    input.appointmentDate,
    input.appointmentTime,
  )
  if (!appointmentTimestamp) {
    return { error: 'Please provide a valid appointment date and time.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { error } = await supabase.from('appointments').insert({
    profile_id: input.profileId.trim(),
    title,
    doctor_name: input.doctorName.trim() || null,
    specialty: input.specialty.trim() || null,
    location: input.location.trim() || null,
    appointment_date: appointmentTimestamp,
    notes: input.notes.trim() || null,
    reminder_sent: false,
  })

  if (error) {
    console.error('Supabase appointment insert error:', error.message)
    return {
      error:
        'We could not save this appointment. Please check the details and try again.',
    }
  }

  revalidatePath('/dashboard')
  revalidatePath('/appointments')
  await logAuditEvent({
    action: 'create_appointment',
    resourceType: 'appointment',
    profileId: input.profileId.trim(),
  })
  return undefined
}

export async function deleteAppointment(
  appointmentId: string,
): Promise<void> {
  const id = appointmentId.trim()
  if (!id) {
    return
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: appt, error: apptErr } = await supabase
    .from('appointments')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (apptErr || !appt) return

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id')
    .eq('id', appt.profile_id)
    .eq('owner_id', user.id)
    .single()

  if (profileErr || !profile) return

  const { error } = await supabase.from('appointments').delete().eq('id', id)
  if (error) {
    console.error('Supabase appointment delete error:', error.message)
    return
  }

  revalidatePath('/dashboard')
  revalidatePath('/appointments')
  await logAuditEvent({
    action: 'delete_appointment',
    resourceType: 'appointment',
    resourceId: id,
    profileId: appt.profile_id as string,
  })
  return
}

export type UpdateAppointmentInput = {
  appointmentId: string
  profileId: string
  title: string
  doctorName: string
  specialty: string
  location: string
  appointmentDate: string
  appointmentTime: string
  notes: string
}

export async function updateAppointment(
  input: UpdateAppointmentInput,
): Promise<{ error: string } | undefined> {
  const id = input.appointmentId.trim()
  const title = input.title.trim()
  if (!id) return { error: 'Appointment ID is required.' }
  if (!title) return { error: 'Please enter a title.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: appt, error: apptErr } = await supabase
    .from('appointments')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (apptErr || !appt) return { error: 'Appointment not found.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', appt.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'You do not have access to this appointment.' }

  const appointmentDate = buildAppointmentTimestamp(
    input.appointmentDate.trim(),
    input.appointmentTime.trim(),
  )

  const { error } = await supabase
    .from('appointments')
    .update({
      title,
      doctor_name: input.doctorName.trim() || null,
      specialty: input.specialty.trim() || null,
      location: input.location.trim() || null,
      appointment_date: appointmentDate,
      notes: input.notes.trim() || null,
    })
    .eq('id', id)

  if (error) {
    console.error('updateAppointment error:', error.message)
    return { error: 'Could not update appointment. Please try again.' }
  }

  revalidatePath('/appointments')
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'update_appointment',
    resourceType: 'appointment',
    resourceId: id,
    profileId: appt.profile_id,
  })
  redirect(`/appointments?profileId=${encodeURIComponent(appt.profile_id)}&apptAction=updated`)
}
