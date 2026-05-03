'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { logAuditEvent } from '@/lib/audit-log'
import { inviteCircleMember } from '@/app/actions/circle'

export type CreateOnboardingProfileInput = {
  firstName: string
  lastName: string
  dateOfBirth?: string
  bloodType?: string
  medicalConditions: string[]
  allergies: string[]
  relationship?: 'parent' | 'spouse' | 'sibling' | 'child' | 'friend' | 'other'
}

export type CreateOnboardingMedicationInput = {
  profileId: string
  name: string
  dosage: string
  frequency: string
  refillDate: string
  refillsRemaining?: number | null
}

export type InviteOnboardingCircleInput = {
  profileId: string
  email: string
  fullName: string
  role: string
  profileState?: string
  medicationState?: string
}

export type SaveHealthInfoInput = {
  gender?: 'male' | 'female' | 'non-binary' | 'prefer_not_to_say'
  dateOfBirth?: string
  bloodType?: 'unknown' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-'
  zipCode?: string
  careSituation?: 'independent' | 'family' | 'professional' | 'facility'
}

export type UserPreferencesPrimaryConcernFields = {
  primary_concern?:
    | 'medications'
    | 'appointments'
    | 'emergency'
    | 'coordination'
    | null
}

export async function setUserMode(
  mode: 'self' | 'caregiver',
): Promise<{ error: string } | { success: true }> {
  if (mode !== 'self' && mode !== 'caregiver') {
    return { error: 'Please choose a valid setup mode.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Please sign in again.' }
  }

  const { error } = await supabase
    .from('user_preferences')
    .upsert(
      {
        user_id: user.id,
        mode,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )

  if (error) {
    console.error('setUserMode upsert error:', error.message)
    return { error: 'We could not save your setup preference. Please try again.' }
  }

  revalidatePath('/onboarding')
  revalidatePath('/dashboard')
  return { success: true }
}

export async function dismissChecklist(): Promise<{ error: string } | { success: true }> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Please sign in again.' }
  }

  const { error } = await supabase
    .from('user_preferences')
    .upsert(
      {
        user_id: user.id,
        onboarding_checklist_dismissed: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )

  if (error) {
    console.error('dismissChecklist upsert error:', error.message)
    return { error: 'We could not dismiss the checklist. Please try again.' }
  }

  revalidatePath('/dashboard')
  return { success: true }
}

export async function createCareProfileOnboarding(
  input: CreateOnboardingProfileInput,
): Promise<{ error: string } | undefined> {
  const firstName = input.firstName.trim()
  const lastName = input.lastName.trim()
  const fullName = [firstName, lastName].filter(Boolean).join(' ').trim()

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: pref } = await supabase
    .from('user_preferences')
    .select('mode')
    .eq('user_id', user.id)
    .single()

  const mode = pref?.mode === 'self' ? 'self' : 'caregiver'
  if (!fullName) {
    return {
      error: mode === 'self' ? 'Please enter your name.' : 'Please enter their name.',
    }
  }
  const relationship =
    mode === 'self'
      ? 'self'
      : (input.relationship ?? '').trim().toLowerCase()

  if (
    mode === 'caregiver' &&
    !['parent', 'spouse', 'sibling', 'child', 'friend', 'other'].includes(relationship)
  ) {
    return { error: 'Please choose your relationship to them.' }
  }

  const { data, error } = await supabase
    .from('care_profiles')
    .insert({
      owner_id: user.id,
      full_name: fullName,
      date_of_birth: (input.dateOfBirth ?? '').trim() || null,
      blood_type: (input.bloodType ?? '').trim() || null,
      medical_conditions: input.medicalConditions,
      allergies: input.allergies,
      is_self: mode === 'self',
      relationship,
    })
    .select('id')
    .single()

  if (error || !data?.id) {
    console.error('Onboarding care profile insert error:', error?.message)
    return { error: 'We could not save this profile. Please try again.' }
  }
  await logAuditEvent({
    action: 'create_profile',
    resourceType: 'profile',
    resourceId: data.id as string,
    metadata: { fullName, isSelf: mode === 'self' },
  })

  revalidatePath('/dashboard')
  revalidatePath('/profile/new')
  redirect(`/onboarding/health-info?profileId=${encodeURIComponent(data.id as string)}&profile=created`)
}

export async function saveHealthInfo(
  profileId: string,
  data: SaveHealthInfoInput,
): Promise<{ error: string } | { success: true }> {
  const id = profileId.trim()
  if (!id) {
    return { error: 'A care profile is required.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Please sign in again.' }
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    return { error: 'We could not find that profile.' }
  }

  const updates: {
    gender?: string
    date_of_birth?: string
    blood_type?: string
    zip_code?: string
    care_situation?: 'independent' | 'family' | 'professional' | 'facility'
  } = {}

  const zip = data.zipCode?.trim() ?? ''
  if (zip && !/^\d{5}$/.test(zip)) {
    return { error: 'Zip code must be a valid 5-digit US ZIP code.' }
  }

  const careSituation = data.careSituation?.trim() ?? ''
  if (
    careSituation &&
    !['independent', 'family', 'professional', 'facility'].includes(careSituation)
  ) {
    return { error: 'Care situation must be independent, family, professional, or facility.' }
  }

  if (data.gender) {
    updates.gender = data.gender
  }
  if (data.dateOfBirth?.trim()) {
    updates.date_of_birth = data.dateOfBirth.trim()
  }
  if (data.bloodType) {
    updates.blood_type = data.bloodType
  }
  if (zip) {
    updates.zip_code = zip
  }
  if (careSituation) {
    updates.care_situation = careSituation as 'independent' | 'family' | 'professional' | 'facility'
  }

  if (Object.keys(updates).length === 0) {
    return { success: true }
  }

  const { error } = await supabase
    .from('care_profiles')
    .update(updates)
    .eq('id', id)

  if (error) {
    console.error('saveHealthInfo update error:', error.message)
    return { error: 'We could not save health info. Please try again.' }
  }
  await logAuditEvent({
    action: 'update_profile_health',
    resourceType: 'profile',
    profileId: id,
    metadata: {
      gender: data.gender,
      hasDateOfBirth: !!data.dateOfBirth,
      hasBloodType: !!data.bloodType,
      hasZipCode: !!data.zipCode,
    },
  })

  revalidatePath('/dashboard')
  revalidatePath(`/profile/${id}`)
  return { success: true }
}

export async function createMedicationOnboarding(
  input: CreateOnboardingMedicationInput,
): Promise<{ error: string } | { success: true }> {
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
    refills_remaining: input.refillsRemaining ?? null,
    is_active: true,
  })

  if (error) {
    console.error('Onboarding medication insert error:', error.message)
    return { error: 'We could not save this medication. Please try again.' }
  }
  await logAuditEvent({
    action: 'create_medication',
    resourceType: 'medication',
    profileId: input.profileId,
    metadata: { medicationName: input.name },
  })

  revalidatePath('/dashboard')
  revalidatePath('/medications')
  return { success: true }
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

export async function savePrimaryConcern(
  concern: 'medications' | 'appointments' | 'emergency' | 'coordination'
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  const { error } = await supabase
    .from('user_preferences')
    .upsert(
      { user_id: user.id, primary_concern: concern },
      { onConflict: 'user_id' }
    )

  if (error) {
    console.error('savePrimaryConcern:', error.message)
    return { error: 'Could not save your preference. Please try again.' }
  }

  await logAuditEvent({
    action: 'update_profile',
    resourceType: 'profile',
    metadata: { event: 'primary_concern_set', concern },
  })

  return {}
}
