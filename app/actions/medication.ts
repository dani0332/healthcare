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
  redirect('/dashboard')
}
