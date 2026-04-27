'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logAuditEvent } from '@/lib/audit-log'

type CreateCareProfileInput = {
  fullName: string
  dateOfBirth: string
  bloodType: string
  medicalConditions: string[]
  allergies: string[]
  notes: string
}

type UpdateCareProfileInput = {
  profileId: string
  fullName: string
  gender: string
  dateOfBirth: string
  bloodType: string
  zipCode?: string
  careSituation?: 'independent' | 'family' | 'professional' | 'facility'
  medicalConditions: string[]
  allergies: string[]
  notes: string
  emergencyContactName: string
  emergencyContactPhone: string
  emergencyContactRelationship: string
  primaryCareDoctor: string
  primaryCareDoctorPhone: string
  insuranceProvider: string
  insurancePolicyNumber: string
  pinnedNotes: string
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

export async function updateCareProfile(input: UpdateCareProfileInput) {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const profileId = input.profileId.trim()
  if (!profileId) {
    return { error: 'A care profile id is required.' }
  }

  const fullName = input.fullName.trim()
  if (!fullName) {
    return { error: 'Please enter a full name.' }
  }

  const zip = input.zipCode?.trim() ?? ''
  if (zip && !/^\d{5}$/.test(zip)) {
    return { error: 'Zip code must be a valid 5-digit US ZIP code.' }
  }

  const careSituation = input.careSituation?.trim() ?? ''
  if (
    careSituation &&
    !['independent', 'family', 'professional', 'facility'].includes(careSituation)
  ) {
    return { error: 'Care situation must be independent, family, professional, or facility.' }
  }

  const { data: profile, error: profileError } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', profileId)
    .single()

  if (profileError || !profile || profile.owner_id !== user.id) {
    return { error: 'We could not find that profile or you do not have access.' }
  }

  const { error } = await supabase
    .from('care_profiles')
    .update({
      full_name: fullName,
      gender: input.gender.trim() || null,
      date_of_birth: input.dateOfBirth.trim() || null,
      blood_type: input.bloodType.trim() || null,
      zip_code: zip || null,
      care_situation: careSituation || null,
      medical_conditions: input.medicalConditions,
      allergies: input.allergies,
      notes: input.notes.trim() || null,
      emergency_contact_name: input.emergencyContactName.trim() || null,
      emergency_contact_phone: input.emergencyContactPhone.trim() || null,
      emergency_contact_relationship: input.emergencyContactRelationship.trim() || null,
      primary_care_doctor: input.primaryCareDoctor.trim() || null,
      primary_care_doctor_phone: input.primaryCareDoctorPhone.trim() || null,
      insurance_provider: input.insuranceProvider.trim() || null,
      insurance_policy_number: input.insurancePolicyNumber.trim() || null,
      pinned_notes: input.pinnedNotes.trim() || null,
    })
    .eq('id', profileId)

  if (error) {
    console.error('Supabase update error:', error.message)
    return { error: error.message }
  }

  revalidatePath('/dashboard')
  revalidatePath(`/profile/${profileId}`)
  revalidatePath(`/profile/${profileId}/edit`)
  await logAuditEvent({
    action: 'update_profile',
    resourceType: 'profile',
    resourceId: profileId,
    profileId,
  })
  redirect(`/profile/${profileId}?updated=1`)
}