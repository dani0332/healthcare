'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logAuditEvent } from '@/lib/audit-log'

export async function scheduleAccountDeletion(
  reason: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  // Check if already scheduled
  const { data: existing } = await supabase
    .from('user_deletions')
    .select('id, cancelled_at')
    .eq('user_id', user.id)
    .single()

  if (existing && !existing.cancelled_at) {
    return { error: 'Account deletion is already scheduled.' }
  }

  const { error } = await supabase
    .from('user_deletions')
    .upsert({
      user_id: user.id,
      scheduled_at: new Date().toISOString(),
      deletion_due_at: new Date(
        Date.now() + 30 * 24 * 60 * 60 * 1000
      ).toISOString(),
      cancelled_at: null,
      reason: reason.trim() || null,
    }, { onConflict: 'user_id' })

  if (error) {
    console.error('scheduleAccountDeletion error:', error.message)
    return { error: 'Could not schedule deletion. Please try again.' }
  }

  await logAuditEvent({
    action: 'delete_profile',
    resourceType: 'profile',
    metadata: { type: 'account_deletion_scheduled' },
  })

  revalidatePath('/settings')
  return {}
}

export async function cancelAccountDeletion(): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  const { error } = await supabase
    .from('user_deletions')
    .update({ cancelled_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('cancelled_at', null)

  if (error) {
    console.error('cancelAccountDeletion error:', error.message)
    return { error: 'Could not cancel deletion. Please try again.' }
  }

  await logAuditEvent({
    action: 'update_profile',
    resourceType: 'profile',
    metadata: { type: 'account_deletion_cancelled' },
  })

  revalidatePath('/settings')
  return {}
}

export async function getDeletionStatus(): Promise<{
  isScheduled: boolean
  deletionDueAt: string | null
}> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { isScheduled: false, deletionDueAt: null }

  const { data } = await supabase
    .from('user_deletions')
    .select('deletion_due_at, cancelled_at')
    .eq('user_id', user.id)
    .single()

  if (!data || data.cancelled_at) {
    return { isScheduled: false, deletionDueAt: null }
  }

  return {
    isScheduled: true,
    deletionDueAt: data.deletion_due_at,
  }
}
