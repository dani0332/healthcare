'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { inviteCircleMember } from '@/app/actions/circle'

export type CreateOnboardingProfileInput = {
  fullName: string
  dateOfBirth: string
  bloodType: string
  medicalConditions: string[]
  allergies: string[]
  notes: string
}

export type CreateOnboardingMedicationInput = {
  profileId: string
  name: string
  dosage: string
  frequency: string
  refillDate: string
}

export type InviteOnboardingCircleInput = {
  profileId: string
  email: string
  fullName: string
  role: string
  profileState?: string
  medicationState?: string
}

export async function createCareProfileOnboarding(
  input: CreateOnboardingProfileInput,
): Promise<{ error: string } | undefined> {
  const fullName = input.fullName.trim()
  if (!fullName) {
    return { error: 'Please enter your loved one\'s full name.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data, error } = await supabase
    .from('care_profiles')
    .insert({
      owner_id: user.id,
      full_name: fullName,
      date_of_birth: input.dateOfBirth.trim() || null,
      blood_type: input.bloodType.trim() || null,
      medical_conditions: input.medicalConditions,
      allergies: input.allergies,
      notes: input.notes.trim() || null,
    })
    .select('id')
    .single()

  if (error || !data?.id) {
    console.error('Onboarding care profile insert error:', error?.message)
    return { error: 'We could not save this profile. Please try again.' }
  }

  revalidatePath('/dashboard')
  revalidatePath('/profile/new')
  redirect(`/onboarding/medication?profileId=${encodeURIComponent(data.id as string)}&profile=created`)
}

export async function createMedicationOnboarding(
  input: CreateOnboardingMedicationInput,
): Promise<{ error: string } | undefined> {
  const profileId = input.profileId.trim()
  if (!profileId) {
    return { error: 'A care profile is required.' }
  }

  const name = input.name.trim()
  if (!name) {
    return { error: 'Please enter a medication name.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile, error: profileError } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', profileId)
    .single()

  if (profileError || !profile || profile.owner_id !== user.id) {
    return { error: 'We could not find that profile.' }
  }

  const { error } = await supabase.from('medications').insert({
    profile_id: profileId,
    name,
    dosage: input.dosage.trim() || null,
    frequency: input.frequency.trim() || null,
    refill_date: input.refillDate.trim() || null,
    is_active: true,
  })

  if (error) {
    console.error('Onboarding medication insert error:', error.message)
    return { error: 'We could not save this medication. Please try again.' }
  }

  revalidatePath('/dashboard')
  revalidatePath('/medications')
  redirect(`/onboarding/circle?profileId=${encodeURIComponent(profileId)}&profile=created&medication=created`)
}

export async function inviteCircleMemberOnboarding(
  input: InviteOnboardingCircleInput,
): Promise<{ error: string } | undefined> {
  const profileId = input.profileId.trim()
  if (!profileId) {
    return { error: 'A care profile is required to send an invitation.' }
  }

  const result = await inviteCircleMember({
    profileId,
    email: input.email,
    fullName: input.fullName,
    role: input.role,
  })

  if ('error' in result) {
    return { error: result.error }
  }

  revalidatePath('/dashboard')
  revalidatePath('/circle')
  const profileState = input.profileState?.trim() || 'created'
  const medicationState = input.medicationState?.trim() || 'skipped'
  redirect(
    `/onboarding/complete?profileId=${encodeURIComponent(profileId)}&profile=${encodeURIComponent(
      profileState,
    )}&medication=${encodeURIComponent(medicationState)}&circle=invited`,
  )
}
