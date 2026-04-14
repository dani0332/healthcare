'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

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

  const { error } = await supabase.from('appointments').delete().eq('id', id)
  if (error) {
    console.error('Supabase appointment delete error:', error.message)
    return
  }

  revalidatePath('/dashboard')
  revalidatePath('/appointments')
  return
}
