'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

export type CreateMedicationInput = {
  profileId: string
  name: string
  dosage: string
  frequency: string
  prescribingDoctor: string
  pharmacy: string
  refillDate: string
  uses: string
  sideEffects: string
}

export type UpdateMedicationInput = {
  medicationId: string
  name: string
  dosage: string
  frequency: string
  prescribingDoctor: string
  pharmacy: string
  refillDate: string
  uses: string
  sideEffects: string
  isActive: boolean
}

export async function createMedication(
  input: CreateMedicationInput,
): Promise<{ error: string } | undefined> {
  const name = input.name.trim()
  if (!name) {
    return { error: 'Please enter a medication name.' }
  }

  if (!input.profileId?.trim()) {
    return { error: 'A care profile is required to add a medication.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { error } = await supabase.from('medications').insert({
    profile_id: input.profileId.trim(),
    name,
    dosage: input.dosage.trim() || null,
    frequency: input.frequency.trim() || null,
    prescribing_doctor: input.prescribingDoctor.trim() || null,
    pharmacy: input.pharmacy.trim() || null,
    refill_date: input.refillDate.trim() || null,
    uses: input.uses.trim() || null,
    side_effects: input.sideEffects.trim() || null,
    is_active: true,
  })

  if (error) {
    console.error('Supabase medication insert error:', error.message)
    return {
      error:
        'We could not save this medication. Please check the details and try again. If it keeps happening, contact support.',
    }
  }

  revalidatePath('/dashboard')
  revalidatePath('/medications')
  redirect(`/medications?profileId=${encodeURIComponent(input.profileId.trim())}`)
}

export async function markMedicationInactive(medicationId: string) {
  const id = medicationId.trim()
  if (!id) {
    redirect('/dashboard')
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (medErr || !med) {
    redirect('/dashboard')
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', med.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    redirect('/dashboard')
  }

  const { error } = await supabase.from('medications').update({ is_active: false }).eq('id', id)

  if (error) {
    console.error('Supabase medication update error:', error.message)
    redirect('/dashboard')
  }

  revalidatePath('/medications')
  revalidatePath('/dashboard')
  redirect(
    `/medications?profileId=${encodeURIComponent(med.profile_id)}&medAction=inactive`,
  )
}

export async function deleteMedication(medicationId: string) {
  const id = medicationId.trim()
  if (!id) {
    redirect('/dashboard')
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (medErr || !med) {
    redirect('/dashboard')
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', med.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    redirect('/dashboard')
  }

  const { error } = await supabase.from('medications').delete().eq('id', id)

  if (error) {
    console.error('Supabase medication delete error:', error.message)
    redirect('/dashboard')
  }

  revalidatePath('/medications')
  revalidatePath('/dashboard')
  redirect(
    `/medications?profileId=${encodeURIComponent(med.profile_id)}&medAction=deleted`,
  )
}

export async function updateMedication(
  input: UpdateMedicationInput,
): Promise<{ error: string } | undefined> {
  const id = input.medicationId.trim()
  if (!id) {
    return { error: 'Medication id is required.' }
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

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (medErr || !med) {
    return { error: 'Medication not found.' }
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', med.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    return { error: 'You do not have access to this medication.' }
  }

  const { error } = await supabase
    .from('medications')
    .update({
      name,
      dosage: input.dosage.trim() || null,
      frequency: input.frequency.trim() || null,
      prescribing_doctor: input.prescribingDoctor.trim() || null,
      pharmacy: input.pharmacy.trim() || null,
      refill_date: input.refillDate.trim() || null,
      uses: input.uses.trim() || null,
      side_effects: input.sideEffects.trim() || null,
      is_active: input.isActive,
    })
    .eq('id', id)

  if (error) {
    console.error('Supabase medication update error:', error.message)
    return {
      error:
        'We could not update this medication. Please check the details and try again.',
    }
  }

  revalidatePath('/medications')
  revalidatePath(`/medications/${id}`)
  revalidatePath(`/medications/${id}/edit`)
  revalidatePath('/dashboard')
  redirect(`/medications/${id}?medAction=updated`)
}

export async function setMedicationActiveState(
  medicationId: string,
  isActive: boolean,
) {
  const id = medicationId.trim()
  if (!id) {
    redirect('/dashboard')
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (medErr || !med) {
    redirect('/dashboard')
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', med.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    redirect('/dashboard')
  }

  const { error } = await supabase
    .from('medications')
    .update({ is_active: isActive })
    .eq('id', id)

  if (error) {
    console.error('Supabase medication active-state error:', error.message)
    redirect('/dashboard')
  }

  revalidatePath('/medications')
  revalidatePath(`/medications/${id}`)
  revalidatePath('/dashboard')
  redirect(`/medications/${id}?medAction=${isActive ? 'active' : 'inactive'}`)
}

export async function markAsRefilled(
  medicationId: string,
  newRefillDate: string,
): Promise<{ error?: string }> {
  const id = medicationId.trim()
  const refillDate = newRefillDate.trim()
  if (!id || !refillDate) {
    return { error: 'A medication and refill date are required.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Please sign in again.' }
  }

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (medErr || !med) {
    return { error: 'Medication not found.' }
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', med.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    return { error: 'You do not have access to this medication.' }
  }

  const { error } = await supabase
    .from('medications')
    .update({ refill_date: refillDate })
    .eq('id', id)

  if (error) {
    console.error('Supabase medication refill update error:', error.message)
    return { error: 'We could not update the refill date. Please try again.' }
  }

  revalidatePath('/medications')
  revalidatePath(`/medications/${id}`)
  revalidatePath('/dashboard')
  return {}
}
