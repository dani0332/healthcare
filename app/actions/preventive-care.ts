'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { calcNextDueDate } from '@/lib/preventive-care-utils'

export type PreventiveCareRow = {
  id: string
  profile_id: string
  care_type: string
  last_completed_date: string | null
  recommended_interval_months: number
  next_due_date: string | null
  provider_name: string | null
  provider_phone: string | null
  provider_address: string | null
  snoozed_until: string | null
  notes: string | null
  is_active: boolean
}

const DEFAULT_SCREENINGS: {
  care_type: string
  recommended_interval_months: number
  gender?: 'male' | 'female'
  min_age?: number
  max_age?: number
}[] = [
  { care_type: 'Eye exam', recommended_interval_months: 12 },
  { care_type: 'Dental cleaning', recommended_interval_months: 6 },
  { care_type: 'Annual physical', recommended_interval_months: 12 },
  { care_type: 'Flu shot', recommended_interval_months: 12 },
  { care_type: 'Skin check', recommended_interval_months: 24 },
  { care_type: 'Mammogram', recommended_interval_months: 12, gender: 'female', min_age: 40 },
  { care_type: 'Pap smear', recommended_interval_months: 36, gender: 'female', max_age: 65 },
  { care_type: 'Prostate PSA', recommended_interval_months: 12, gender: 'male', min_age: 50 },
  { care_type: 'Colonoscopy', recommended_interval_months: 120, min_age: 45 },
  { care_type: 'Bone density scan', recommended_interval_months: 24, gender: 'female', min_age: 65 },
]

export async function getOrSeedPreventiveCare(
  profileId: string,
): Promise<{ data: PreventiveCareRow[]; error?: string }> {
  const pid = profileId.trim()
  if (!pid) return { data: [] }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [], error: 'Not authenticated.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id, date_of_birth')
    .eq('id', pid)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { data: [], error: 'Profile not found.' }

  const { data: existing, error: fetchErr } = await supabase
    .from('preventive_care')
    .select('*')
    .eq('profile_id', pid)
    .eq('is_active', true)
    .order('care_type', { ascending: true })

  if (fetchErr) {
    console.error('preventive care fetch error:', fetchErr.message)
    return { data: [], error: fetchErr.message }
  }

  const profileRecords = (existing ?? []).filter(
    (r) => r.profile_id === pid,
  )
  if (profileRecords.length > 0) return { data: profileRecords as PreventiveCareRow[] }

  // Seed defaults based on age and gender
  const dob = profile.date_of_birth ? new Date(profile.date_of_birth) : null
  const age = dob
    ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
    : null
  const gender = null

  const rows = DEFAULT_SCREENINGS.filter((s) => {
    if (s.gender && gender && s.gender !== gender) return false
    if (s.min_age && age !== null && age < s.min_age) return false
    if (s.max_age && age !== null && age >= s.max_age) return false
    return true
  }).map((s) => ({
    profile_id: pid,
    care_type: s.care_type,
    recommended_interval_months: s.recommended_interval_months,
    last_completed_date: null,
    next_due_date: null,
    provider_name: null,
    provider_phone: null,
    provider_address: null,
    snoozed_until: null,
    notes: null,
    is_active: true,
  }))

  if (rows.length === 0) return { data: [] }

  const { data: seeded, error: seedErr } = await supabase
    .from('preventive_care')
    .insert(rows)
    .select('*')

  if (seedErr) return { data: [], error: seedErr.message }
  return { data: (seeded ?? []) as PreventiveCareRow[] }
}

export async function markPreventiveCareDone(
  id: string,
  completedDate: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const { data: item, error: fetchErr } = await supabase
    .from('preventive_care')
    .select('id, profile_id, recommended_interval_months')
    .eq('id', id)
    .single()

  if (fetchErr || !item) return { error: 'Record not found.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', item.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'Access denied.' }

  const nextDueDate = calcNextDueDate(completedDate, item.recommended_interval_months)

  const { error } = await supabase
    .from('preventive_care')
    .update({
      last_completed_date: completedDate,
      next_due_date: nextDueDate,
      snoozed_until: null,
    })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/appointments')
  revalidatePath('/dashboard')
  return {}
}

export async function snoozePreventiveCare(
  id: string,
  snoozedUntil: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const { data: item, error: fetchErr } = await supabase
    .from('preventive_care')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (fetchErr || !item) return { error: 'Record not found.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', item.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'Access denied.' }

  const { error } = await supabase
    .from('preventive_care')
    .update({ snoozed_until: snoozedUntil })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/appointments')
  revalidatePath('/dashboard')
  return {}
}

export async function upsertPreventiveCare(input: {
  id?: string
  profileId: string
  careType: string
  recommendedIntervalMonths: number
  lastCompletedDate: string | null
  providerName: string | null
  providerPhone: string | null
  providerAddress: string | null
  notes: string | null
}): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', input.profileId)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'Access denied.' }

  const nextDueDate = calcNextDueDate(
    input.lastCompletedDate,
    input.recommendedIntervalMonths,
  )

  const payload = {
    profile_id: input.profileId,
    care_type: input.careType.trim(),
    recommended_interval_months: input.recommendedIntervalMonths,
    last_completed_date: input.lastCompletedDate || null,
    next_due_date: nextDueDate,
    provider_name: input.providerName?.trim() || null,
    provider_phone: input.providerPhone?.trim() || null,
    provider_address: input.providerAddress?.trim() || null,
    notes: input.notes?.trim() || null,
    is_active: true,
  }

  if (input.id) {
    const { error } = await supabase
      .from('preventive_care')
      .update(payload)
      .eq('id', input.id)
    if (error) {
      console.error('preventive care update error:', JSON.stringify({ message: error.message, code: error.code, details: error.details, hint: error.hint }))
      return { error: error.message }
    }
  } else {
    const { data, error } = await supabase
      .from('preventive_care')
      .insert(payload)
      .select('id')
      .single()
    if (error) {
      console.error('preventive care insert error:', JSON.stringify({ message: error.message, code: error.code, details: error.details, hint: error.hint }))
      return { error: error.message }
    }
  }

  revalidatePath('/appointments')
  revalidatePath('/dashboard')
  return {}
}

export async function deletePreventiveCare(
  id: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Not authenticated.' }

  const { data: item, error: fetchErr } = await supabase
    .from('preventive_care')
    .select('id, profile_id')
    .eq('id', id)
    .single()

  if (fetchErr || !item) return { error: 'Record not found.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', item.profile_id)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'Access denied.' }

  const { error } = await supabase
    .from('preventive_care')
    .update({ is_active: false })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/appointments')
  revalidatePath('/dashboard')
  return {}
}

export async function getPreventiveCareAlerts(
  profileId: string,
): Promise<{ data: PreventiveCareRow[]; error?: string }> {
  const pid = profileId.trim()
  if (!pid) return { data: [] }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [] }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const in60Days = new Date(today)
  in60Days.setDate(in60Days.getDate() + 60)

  const { data, error } = await supabase
    .from('preventive_care')
    .select('*')
    .eq('profile_id', pid)
    .eq('is_active', true)
    .or(`next_due_date.is.null,next_due_date.lte.${in60Days.toISOString().slice(0, 10)}`)
    .order('next_due_date', { ascending: true, nullsFirst: true })

  if (error) return { data: [], error: error.message }

  // Filter out snoozed items
  const filtered = (data ?? []).filter((item) => {
    if (!item.snoozed_until) return true
    const snooze = new Date(item.snoozed_until)
    return snooze < today
  })

  return { data: filtered as PreventiveCareRow[] }
}
