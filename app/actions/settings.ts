'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function updateAccountName(
  fullName: string,
): Promise<{ error?: string }> {
  const name = fullName.trim()
  if (!name) return { error: 'Please enter your name.' }
  if (name.length > 100) return { error: 'Name must be under 100 characters.' }

  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  const { error } = await supabase.auth.updateUser({
    data: { full_name: name },
  })

  if (error) return { error: error.message }

  revalidatePath('/settings')
  revalidatePath('/dashboard')
  return {}
}

export async function updatePassword(
  currentPassword: string,
  newPassword: string,
): Promise<{ error?: string }> {
  if (!currentPassword) return { error: 'Please enter your current password.' }
  if (!newPassword) return { error: 'Please enter a new password.' }
  if (newPassword.length < 8) return { error: 'New password must be at least 8 characters.' }
  if (currentPassword === newPassword) return { error: 'New password must be different from your current password.' }

  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  // Verify current password by attempting sign in
  const { error: signInErr } = await supabase.auth.signInWithPassword({
    email: user.email ?? '',
    password: currentPassword,
  })
  if (signInErr) return { error: 'Current password is incorrect.' }

  const { error } = await supabase.auth.updateUser({ password: newPassword })
  if (error) return { error: error.message }

  revalidatePath('/settings')
  return {}
}

export async function getUserPreferences(): Promise<{
  notify_medication_reminders: boolean
  notify_refill_alerts: boolean
  notify_appointment_reminders: boolean
  notify_bill_alerts: boolean
  notify_checkin_reminder: boolean
}> {
  const defaults = {
    notify_medication_reminders: true,
    notify_refill_alerts: true,
    notify_appointment_reminders: true,
    notify_bill_alerts: true,
    notify_checkin_reminder: true,
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return defaults

  const { data } = await supabase
    .from('user_preferences')
    .select('*')
    .eq('user_id', user.id)
    .single()

  if (!data) return defaults
  return {
    notify_medication_reminders: data.notify_medication_reminders ?? true,
    notify_refill_alerts: data.notify_refill_alerts ?? true,
    notify_appointment_reminders: data.notify_appointment_reminders ?? true,
    notify_bill_alerts: data.notify_bill_alerts ?? true,
    notify_checkin_reminder: data.notify_checkin_reminder ?? true,
  }
}

export async function updateNotificationPreferences(prefs: {
  notify_medication_reminders: boolean
  notify_refill_alerts: boolean
  notify_appointment_reminders: boolean
  notify_bill_alerts: boolean
  notify_checkin_reminder: boolean
}): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  const { error } = await supabase
    .from('user_preferences')
    .upsert(
      {
        user_id: user.id,
        ...prefs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id' },
    )

  if (error) return { error: error.message }

  revalidatePath('/settings')
  return {}
}

export async function getAccountInfo(): Promise<{
  fullName: string
  email: string
  provider: string
  initials: string
}> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) return { fullName: '', email: '', provider: 'email', initials: '' }

  const fullName =
    user.user_metadata?.full_name?.trim() ||
    user.user_metadata?.name?.trim() ||
    ''

  const email = user.email ?? ''
  const provider = user.app_metadata?.provider ?? 'email'

  const initials = fullName
    ? fullName.split(' ').map((w: string) => w[0]).filter(Boolean).slice(0, 2).join('').toUpperCase()
    : email.slice(0, 2).toUpperCase()

  return { fullName, email, provider, initials }
}
