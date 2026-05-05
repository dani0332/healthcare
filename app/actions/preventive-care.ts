'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { calcNextDueDate } from '@/lib/preventive-care-utils'
import { getApplicableRules } from '@/lib/preventive-care/rules'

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
  is_seeded: boolean
}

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
    .select('owner_id, date_of_birth, gender')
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

  const allRecords = (existing ?? []).filter(
    (r) => r.profile_id === pid,
  )

  // If seeded records already exist, return all active records (seeded + manual)
  const seededRecords = allRecords.filter((r) => r.is_seeded)
  if (seededRecords.length > 0) return { data: allRecords as PreventiveCareRow[] }

  // No seeded records yet — run the engine and seed, then fetch all records
  // (manual records added before seeding will be preserved)

  // Seed defaults using the 20-rule engine
  const dob = profile.date_of_birth ? new Date(profile.date_of_birth + 'T12:00:00') : null
  const age = dob
    ? Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
    : 40 // fallback age if DOB unknown — seeds universal screenings
  const rawGender = (profile.gender as string | null)?.toLowerCase().trim()
  const sex: 'male' | 'female' | null =
    rawGender === 'male' ? 'male' : rawGender === 'female' ? 'female' : null

  const applicableRules = getApplicableRules(age, sex)

  const rows = applicableRules.map((rule) => ({
    profile_id: pid,
    care_type: rule.name,
    recommended_interval_months: rule.frequencyMonths === 0 ? 999 : rule.frequencyMonths,
    last_completed_date: null,
    next_due_date: null,
    provider_name: null,
    provider_phone: null,
    provider_address: null,
    snoozed_until: null,
    notes: null,
    is_active: true,
    is_seeded: true,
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
