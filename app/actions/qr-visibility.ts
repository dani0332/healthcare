'use server'

import { createClient } from '@/lib/supabase/server'
import { nanoid } from 'nanoid'
import { revalidatePath } from 'next/cache'
import { type QrVisibility, QR_VISIBILITY_DEFAULTS } from '@/lib/qr-visibility-utils'
import { logAuditEvent } from '@/lib/audit-log'

export type { QrVisibility } from '@/lib/qr-visibility-utils'

type QrVisibilityRow = QrVisibility & {
  emergency_token: string | null
}

async function assertProfileOwner(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  userId: string
) {
  const { data: profile, error } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', profileId)
    .single()
  if (error || !profile || profile.owner_id !== userId) return false
  return true
}

export async function getQrVisibility(
  profileId: string,
): Promise<QrVisibility> {
  const supabase = await createClient()

  const { data } = await supabase
    .from('qr_visibility')
    .select('*')
    .eq('profile_id', profileId)
    .single()

  if (!data) return { ...QR_VISIBILITY_DEFAULTS }

  return {
    show_age: data.show_age ?? QR_VISIBILITY_DEFAULTS.show_age,
    show_date_of_birth: data.show_date_of_birth ?? QR_VISIBILITY_DEFAULTS.show_date_of_birth,
    show_blood_type: data.show_blood_type ?? QR_VISIBILITY_DEFAULTS.show_blood_type,
    show_medical_conditions: data.show_medical_conditions ?? QR_VISIBILITY_DEFAULTS.show_medical_conditions,
    show_allergies: data.show_allergies ?? QR_VISIBILITY_DEFAULTS.show_allergies,
    show_medications: data.show_medications ?? QR_VISIBILITY_DEFAULTS.show_medications,
    show_prescribing_doctors: data.show_prescribing_doctors ?? QR_VISIBILITY_DEFAULTS.show_prescribing_doctors,
    show_pharmacy: data.show_pharmacy ?? QR_VISIBILITY_DEFAULTS.show_pharmacy,
    show_emergency_contact_name: data.show_emergency_contact_name ?? QR_VISIBILITY_DEFAULTS.show_emergency_contact_name,
    show_emergency_contact_phone: data.show_emergency_contact_phone ?? QR_VISIBILITY_DEFAULTS.show_emergency_contact_phone,
    show_primary_care_doctor: data.show_primary_care_doctor ?? QR_VISIBILITY_DEFAULTS.show_primary_care_doctor,
    show_insurance: data.show_insurance ?? QR_VISIBILITY_DEFAULTS.show_insurance,
    show_pinned_notes: data.show_pinned_notes ?? QR_VISIBILITY_DEFAULTS.show_pinned_notes,
  }
}

export async function getQrVisibilityPublic(
  profileId: string,
): Promise<QrVisibility> {
  const supabase = await createClient()

  const { data } = await supabase
    .from('qr_visibility')
    .select('*')
    .eq('profile_id', profileId)
    .single()

  if (!data) return { ...QR_VISIBILITY_DEFAULTS }

  return {
    show_age: data.show_age ?? QR_VISIBILITY_DEFAULTS.show_age,
    show_date_of_birth: data.show_date_of_birth ?? QR_VISIBILITY_DEFAULTS.show_date_of_birth,
    show_blood_type: data.show_blood_type ?? QR_VISIBILITY_DEFAULTS.show_blood_type,
    show_medical_conditions: data.show_medical_conditions ?? QR_VISIBILITY_DEFAULTS.show_medical_conditions,
    show_allergies: data.show_allergies ?? QR_VISIBILITY_DEFAULTS.show_allergies,
    show_medications: data.show_medications ?? QR_VISIBILITY_DEFAULTS.show_medications,
    show_prescribing_doctors: data.show_prescribing_doctors ?? QR_VISIBILITY_DEFAULTS.show_prescribing_doctors,
    show_pharmacy: data.show_pharmacy ?? QR_VISIBILITY_DEFAULTS.show_pharmacy,
    show_emergency_contact_name: data.show_emergency_contact_name ?? QR_VISIBILITY_DEFAULTS.show_emergency_contact_name,
    show_emergency_contact_phone: data.show_emergency_contact_phone ?? QR_VISIBILITY_DEFAULTS.show_emergency_contact_phone,
    show_primary_care_doctor: data.show_primary_care_doctor ?? QR_VISIBILITY_DEFAULTS.show_primary_care_doctor,
    show_insurance: data.show_insurance ?? QR_VISIBILITY_DEFAULTS.show_insurance,
    show_pinned_notes: data.show_pinned_notes ?? QR_VISIBILITY_DEFAULTS.show_pinned_notes,
  }
}

export async function updateQrVisibility(
  profileId: string,
  visibility: QrVisibility,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', profileId)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'You do not have access to this profile.' }

  const { data: existing } = await supabase
    .from('qr_visibility')
    .select('emergency_token')
    .eq('profile_id', profileId)
    .maybeSingle()
  const existingRow = existing as Pick<QrVisibilityRow, 'emergency_token'> | null
  const emergencyToken = existingRow?.emergency_token ?? nanoid(32)

  const { error } = await supabase
    .from('qr_visibility')
    .upsert(
      {
        profile_id: profileId,
        emergency_token: emergencyToken,
        ...visibility,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id' },
    )

  if (error) return { error: error.message }

  revalidatePath(`/qr-card`)
  revalidatePath(`/emergency/${profileId}`)
  await logAuditEvent({
    action: 'update_qr_visibility',
    resourceType: 'qr_card',
    profileId,
  })
  return {}
}

export async function regenerateEmergencyToken(
  profileId: string
): Promise<{ token?: string; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  if (!(await assertProfileOwner(supabase, profileId, user.id))) {
    return { error: 'Access denied.' }
  }

  const token = nanoid(32)
  const { error } = await supabase
    .from('qr_visibility')
    .update({ emergency_token: token })
    .eq('profile_id', profileId)

  if (error) return { error: 'Could not regenerate token.' }

  await logAuditEvent({
    action: 'update_profile',
    resourceType: 'profile',
    profileId,
    metadata: { event: 'emergency_token_regenerated' },
  })

  return { token }
}
