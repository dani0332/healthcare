'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logAuditEvent } from '@/lib/audit-log'

export type CreateMedicationInput = {
  profileId: string
  name: string
  dosage: string
  frequency: string
  prescribingDoctor: string
  pharmacy: string
  refillDate: string
  refillsRemaining?: number | null
  uses: string
  sideEffects: string
}

export type ImportMedicationInput = {
  name: string
  dosage: string | null
  frequency: string | null
  prescribingDoctor: string | null
  pharmacy: string | null
  refillDate: string | null
  notes: string | null
  needsReview: boolean
}

export type ImportMedicationsOptions = {
  /** When the import originated from a CSV file, pass its byte size for server validation. */
  csvSizeBytes?: number
}

const MAX_CSV_IMPORT_ROWS = 500
const MAX_IMPORT_NAME_LEN = 200
const MAX_IMPORT_DOSAGE_LEN = 100
const MAX_IMPORT_NOTES_LEN = 1000
const MAX_CSV_FILE_BYTES = 1024 * 1024

function sanitizeCsvField(value: string): string {
  return value.replace(/^[=+\-@\t\r]/, '')
}

function validateImportDosageNumeric(
  dosage: string,
  rowNum1: number,
): { error?: string } {
  const t = dosage.trim()
  if (!t) {
    return {}
  }
  const noCommas = t.replace(/,/g, '')
  if (/^-?\d+(\.\d+)?$/.test(noCommas)) {
    const n = parseFloat(noCommas)
    if (!Number.isFinite(n)) {
      return { error: `Row ${rowNum1}: dosage is not a valid number.` }
    }
    return {}
  }
  const withUnit = t.match(/^(-?[\d,]+(?:\.[\d,]+)?)([a-zA-Z%µ/].*)$/)
  if (withUnit) {
    const n = parseFloat(withUnit[1].replace(/,/g, ''))
    if (!Number.isFinite(n)) {
      return { error: `Row ${rowNum1}: dosage is not a valid number.` }
    }
    return {}
  }
  const withSpace = t.match(/^(-?[\d,]+(?:\.[\d,]+)?)\s+\S/)
  if (withSpace) {
    const n = parseFloat(withSpace[1].replace(/,/g, ''))
    if (!Number.isFinite(n)) {
      return { error: `Row ${rowNum1}: dosage is not a valid number.` }
    }
    return {}
  }
  return {}
}

export type UpdateMedicationInput = {
  medicationId: string
  name: string
  dosage: string
  frequency: string
  prescribingDoctor: string
  pharmacy: string
  refillDate: string
  refillsRemaining?: number | null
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
    refills_remaining: input.refillsRemaining ?? null,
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
  await logAuditEvent({
    action: 'create_medication',
    resourceType: 'medication',
    profileId: input.profileId.trim(),
  })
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
  await logAuditEvent({
    action: 'deactivate_medication',
    resourceType: 'medication',
    resourceId: medicationId,
    profileId: med.profile_id,
  })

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
  await logAuditEvent({
    action: 'delete_medication',
    resourceType: 'medication',
    resourceId: id,
    profileId: med.profile_id,
  })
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
      refills_remaining: input.refillsRemaining ?? null,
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
  await logAuditEvent({
    action: 'update_medication',
    resourceType: 'medication',
    resourceId: id,
    profileId: med.profile_id,
  })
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
  await logAuditEvent({
    action: isActive ? 'activate_medication' : 'deactivate_medication',
    resourceType: 'medication',
    resourceId: medicationId,
    profileId: med.profile_id,
    metadata: { isActive },
  })

  revalidatePath('/medications')
  revalidatePath(`/medications/${id}`)
  revalidatePath('/dashboard')
  redirect(`/medications/${id}?medAction=${isActive ? 'active' : 'inactive'}`)
}

export async function markAsRefilled(
  medicationId: string,
  newRefillDate: string,
  refillsRemaining?: number | null,
): Promise<{ error?: string; refillsRemaining?: number | null }> {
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
    .select('id, profile_id, refills_remaining')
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

  const currentRefills =
    typeof refillsRemaining === 'number'
      ? refillsRemaining
      : (med as { refills_remaining?: number | null }).refills_remaining ?? null
  const nextRefills =
    currentRefills == null ? null : currentRefills > 0 ? Math.max(0, currentRefills - 1) : 0

  const { error } = await supabase
    .from('medications')
    .update({ refill_date: refillDate, refills_remaining: nextRefills })
    .eq('id', id)

  if (error) {
    console.error('Supabase medication refill update error:', error.message)
    return { error: 'We could not update the refill date. Please try again.' }
  }
  await logAuditEvent({
    action: 'refill_medication',
    resourceType: 'medication',
    resourceId: medicationId,
    profileId: med.profile_id,
    metadata: { refillsRemaining },
  })

  revalidatePath('/medications')
  revalidatePath(`/medications/${id}`)
  revalidatePath('/dashboard')
  return { refillsRemaining: nextRefills }
}

export async function recordDose(
  medicationId: string,
  takenAt: string,
): Promise<{ error?: string; doseId?: string }> {
  const id = medicationId.trim()
  if (!id) return { error: 'Medication ID is required.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const { data: med, error: medErr } = await supabase
    .from('medications')
    .select('id, profile_id')
    .eq('id', id)
    .single()
  if (medErr || !med) return { error: 'Medication not found.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', med.profile_id)
    .single()
  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'You do not have access to this medication.' }

  const { data, error } = await supabase
    .from('medication_doses')
    .insert({
      medication_id: id,
      profile_id: med.profile_id,
      taken_at: takenAt,
      taken: true,
      skipped: false,
      logged_by: user.id,
      scheduled_date: takenAt.slice(0, 10),
    })
    .select('id')
    .single()

  if (error) {
    console.error(
      'Supabase dose insert error:',
      JSON.stringify({
        message: error.message,
        code: error.code,
        details: error.details,
        hint: error.hint,
      }),
    )
    return { error: `Could not record dose: ${error.message}` }
  }

  revalidatePath(`/medications/${id}`)
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'log_dose',
    resourceType: 'dose',
    resourceId: data.id,
    profileId: med.profile_id,
  })
  return { doseId: data.id }
}

export async function getTodayDoseCount(
  medicationId: string,
): Promise<{ count: number; error?: string }> {
  const id = medicationId.trim()
  if (!id) return { count: 0 }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { count: 0 }

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const todayEnd = new Date()
  todayEnd.setHours(23, 59, 59, 999)

  const { count, error } = await supabase
    .from('medication_doses')
    .select('id', { count: 'exact', head: true })
    .eq('medication_id', id)
    .eq('taken', true)
    .gte('taken_at', todayStart.toISOString())
    .lte('taken_at', todayEnd.toISOString())

  if (error) return { count: 0, error: error.message }
  return { count: count ?? 0 }
}

export async function getTodayDoses(
  medicationId: string,
): Promise<{ doses: { id: string; taken_at: string }[]; error?: string }> {
  const id = medicationId.trim()
  if (!id) return { doses: [] }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { doses: [] }

  const todayStart = new Date()
  todayStart.setHours(0, 0, 0, 0)
  const todayEnd = new Date()
  todayEnd.setHours(23, 59, 59, 999)

  const { data, error } = await supabase
    .from('medication_doses')
    .select('id, taken_at')
    .eq('medication_id', id)
    .eq('taken', true)
    .gte('taken_at', todayStart.toISOString())
    .lte('taken_at', todayEnd.toISOString())
    .order('taken_at', { ascending: true })

  if (error) return { doses: [], error: error.message }
  return { doses: data ?? [] }
}

export async function undoDose(
  doseId: string,
  medicationId: string,
): Promise<{ error?: string }> {
  const id = doseId.trim()
  if (!id) return { error: 'Dose ID is required.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const { data: dose, error: doseErr } = await supabase
    .from('medication_doses')
    .select('id, medication_id, logged_by')
    .eq('id', id)
    .single()
  if (doseErr || !dose) return { error: 'Dose not found.' }
  if (dose.logged_by !== user.id) return { error: 'You cannot undo this dose.' }

  const { error } = await supabase.from('medication_doses').delete().eq('id', id)

  if (error) {
    console.error('Supabase dose delete error:', error.message)
    return { error: 'Could not undo dose. Please try again.' }
  }

  revalidatePath(`/medications/${medicationId}`)
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'undo_dose',
    resourceType: 'dose',
    resourceId: id,
  })
  return {}
}

export async function importMedications(
  profileId: string,
  medications: ImportMedicationInput[],
  options?: ImportMedicationsOptions,
): Promise<{ imported: number; errors: string[]; firstNeedsReviewMedicationId?: string }> {
  const pid = profileId.trim()
  if (!pid) {
    return { imported: 0, errors: ['A care profile is required.'] }
  }
  if (!Array.isArray(medications) || medications.length === 0) {
    return { imported: 0, errors: ['No medications to import.'] }
  }
  if (medications.length > MAX_CSV_IMPORT_ROWS) {
    return { imported: 0, errors: ['CSV import is limited to 500 rows maximum.'] }
  }
  if (options?.csvSizeBytes != null && options.csvSizeBytes > MAX_CSV_FILE_BYTES) {
    return { imported: 0, errors: ['CSV file exceeds 1MB maximum.'] }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', pid)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id) {
    return { imported: 0, errors: ['You do not have access to this profile.'] }
  }

  const rows: Array<{
    profile_id: string
    name: string
    dosage: string | null
    frequency: string | null
    prescribing_doctor: string | null
    pharmacy: string | null
    refill_date: string | null
    uses: null
    side_effects: null
    notes: string | null
    is_active: true
  }> = []
  let firstNeedsReviewIndex = -1

  for (let i = 0; i < medications.length; i += 1) {
    const m = medications[i]
    const rowNum = i + 1
    const name = sanitizeCsvField(m.name ?? '').trim()
    const dosage = sanitizeCsvField(m.dosage ?? '').trim()
    const frequency = sanitizeCsvField(m.frequency ?? '').trim()
    const prescribingDoctor = sanitizeCsvField(m.prescribingDoctor ?? '').trim()
    const pharmacy = sanitizeCsvField(m.pharmacy ?? '').trim()
    const refillDate = sanitizeCsvField(m.refillDate ?? '').trim()
    const rawNotes = sanitizeCsvField(m.notes ?? '').trim()

    if (name.length > MAX_IMPORT_NAME_LEN) {
      return { imported: 0, errors: [`Row ${rowNum}: field exceeds maximum length.`] }
    }
    if (dosage.length > MAX_IMPORT_DOSAGE_LEN) {
      return { imported: 0, errors: [`Row ${rowNum}: field exceeds maximum length.`] }
    }
    if (rawNotes.length > MAX_IMPORT_NOTES_LEN) {
      return { imported: 0, errors: [`Row ${rowNum}: field exceeds maximum length.`] }
    }
    const doseCheck = validateImportDosageNumeric(dosage, rowNum)
    if (doseCheck.error) {
      return { imported: 0, errors: [doseCheck.error] }
    }

    if (!name) continue
    const notes = m.needsReview
      ? `[Needs review] ${rawNotes}`.trim()
      : rawNotes
    if (m.needsReview && firstNeedsReviewIndex === -1) {
      firstNeedsReviewIndex = rows.length
    }
    rows.push({
      profile_id: pid,
      name,
      dosage: dosage || null,
      frequency: frequency || null,
      prescribing_doctor: prescribingDoctor || null,
      pharmacy: pharmacy || null,
      refill_date: refillDate || null,
      uses: null,
      side_effects: null,
      notes: notes || null,
      is_active: true as const,
    })
  }

  if (rows.length === 0) {
    return { imported: 0, errors: ['No valid medication names were found.'] }
  }

  const { data, error } = await supabase
    .from('medications')
    .insert(rows)
    .select('id')
  if (error) {
    console.error('Supabase medication batch import error:', error.message)
    return { imported: 0, errors: ['Could not import medications. Please try again.'] }
  }
  await logAuditEvent({
    action: 'import_medications',
    resourceType: 'medication',
    profileId: profileId,
    metadata: { count: rows.length },
  })

  const firstNeedsReviewMedicationId =
    firstNeedsReviewIndex >= 0
      ? (data?.[firstNeedsReviewIndex] as { id?: string } | undefined)?.id
      : undefined

  revalidatePath('/medications')
  revalidatePath('/dashboard')
  return { imported: rows.length, errors: [], firstNeedsReviewMedicationId }
}
