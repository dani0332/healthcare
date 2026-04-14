'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

type CreateCareProfileInput = {
  fullName: string
  dateOfBirth: string
  bloodType: string
  medicalConditions: string[]
  allergies: string[]
  notes: string
}

export async function createCareProfile(input: CreateCareProfileInput) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { error } = await supabase.from('care_profiles').insert({
    owner_id: user.id,
    full_name: input.fullName,
    date_of_birth: input.dateOfBirth || null,
    blood_type: input.bloodType || null,
    medical_conditions: input.medicalConditions,
    allergies: input.allergies,
    notes: input.notes || null,
  })

  if (error) {
    console.error('Supabase insert error:', error.message)
    return { error: error.message }
  }

  revalidatePath('/dashboard')
  redirect('/dashboard')
}