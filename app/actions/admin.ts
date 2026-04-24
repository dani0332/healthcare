'use server'

import { createClient } from '@/lib/supabase/server'
import { getAdminClient, isAdmin } from '@/lib/admin'
import { revalidatePath } from 'next/cache'
import { logAuditEvent } from '@/lib/audit-log'

export type AdminUserRow = {
  id: string
  email: string
  created_at: string
  last_sign_in_at: string | null
  email_confirmed_at: string | null
  user_metadata: {
    full_name?: string
  }
}

export type AdminUserDetails = {
  id: string
  email: string
  fullName: string
  createdAt: string
  lastSignIn: string | null
  emailConfirmed: boolean
  profileCount: number
  totalMedications: number
  totalDocuments: number
  deletionScheduled: boolean
  deletionDueAt: string | null
}

export async function adminGetUsers(
  search: string = '',
  page: number = 1,
  pageSize: number = 20,
): Promise<{ users: AdminUserDetails[]; total: number; error?: string }> {
  if (!(await isAdmin())) return { users: [], total: 0, error: 'Unauthorized' }

  const adminClient = getAdminClient()

  const { data: authData, error: authError } = await adminClient.auth.admin.listUsers({
    page,
    perPage: pageSize,
  })

  if (authError || !authData) {
    return { users: [], total: 0, error: authError?.message ?? 'Failed to load users' }
  }

  const supabase = await createClient()

  const userIds = authData.users.map((u) => u.id)

  const { data: profiles } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .in('owner_id', userIds)

  const { data: medications } = await supabase
    .from('medications')
    .select('id, profile_id')
    .in('profile_id', (profiles ?? []).map((p) => p.id))

  const { data: documents } = await supabase
    .from('documents')
    .select('id, profile_id')
    .in('profile_id', (profiles ?? []).map((p) => p.id))

  const { data: deletions } = await supabase
    .from('user_deletions')
    .select('user_id, deletion_due_at, cancelled_at')
    .in('user_id', userIds)

  const profilesByOwner = (profiles ?? []).reduce<Record<string, string[]>>(
    (acc, p) => {
      if (!acc[p.owner_id]) acc[p.owner_id] = []
      acc[p.owner_id].push(p.id)
      return acc
    },
    {}
  )

  const medsByProfile = (medications ?? []).reduce<Record<string, number>>(
    (acc, m) => { acc[m.profile_id] = (acc[m.profile_id] ?? 0) + 1; return acc },
    {}
  )

  const docsByProfile = (documents ?? []).reduce<Record<string, number>>(
    (acc, d) => { acc[d.profile_id] = (acc[d.profile_id] ?? 0) + 1; return acc },
    {}
  )

  const deletionByUser = (deletions ?? []).reduce<Record<string, { due: string; cancelled: boolean }>>(
    (acc, d) => {
      acc[d.user_id] = { due: d.deletion_due_at, cancelled: !!d.cancelled_at }
      return acc
    },
    {}
  )

  let filtered = authData.users
  if (search.trim()) {
    const s = search.toLowerCase()
    filtered = filtered.filter(
      (u) =>
        u.email?.toLowerCase().includes(s) ||
        (u.user_metadata?.full_name as string | undefined)
          ?.toLowerCase()
          .includes(s)
    )
  }

  const users: AdminUserDetails[] = filtered.map((u) => {
    const userProfiles = profilesByOwner[u.id] ?? []
    const totalMeds = userProfiles.reduce((sum, pid) => sum + (medsByProfile[pid] ?? 0), 0)
    const totalDocs = userProfiles.reduce((sum, pid) => sum + (docsByProfile[pid] ?? 0), 0)
    const deletion = deletionByUser[u.id]

    return {
      id: u.id,
      email: u.email ?? 'No email',
      fullName: (u.user_metadata?.full_name as string | undefined) ?? '',
      createdAt: u.created_at,
      lastSignIn: u.last_sign_in_at ?? null,
      emailConfirmed: !!u.email_confirmed_at,
      profileCount: userProfiles.length,
      totalMedications: totalMeds,
      totalDocuments: totalDocs,
      deletionScheduled: !!deletion && !deletion.cancelled,
      deletionDueAt: deletion && !deletion.cancelled ? deletion.due : null,
    }
  })

  return { users, total: authData.total ?? users.length }
}

export async function adminSendPasswordReset(
  userId: string,
  email: string,
): Promise<{ error?: string }> {
  if (!(await isAdmin())) return { error: 'Unauthorized' }

  const adminClient = getAdminClient()
  const { error } = await adminClient.auth.resetPasswordForEmail(email, {
    redirectTo: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/callback`,
  })

  if (error) return { error: error.message }

  await logAuditEvent({
    action: 'update_profile',
    resourceType: 'auth',
    resourceId: userId,
    metadata: { adminAction: 'password_reset_sent', targetEmail: email },
  })

  return {}
}

export async function adminForceSignOut(
  userId: string,
): Promise<{ error?: string }> {
  if (!(await isAdmin())) return { error: 'Unauthorized' }

  const adminClient = getAdminClient()
  const { error } = await adminClient.auth.admin.signOut(userId)

  if (error) return { error: error.message }

  await logAuditEvent({
    action: 'update_profile',
    resourceType: 'auth',
    resourceId: userId,
    metadata: { adminAction: 'force_sign_out' },
  })

  return {}
}

export async function adminGetUserAuditLog(
  userId: string,
): Promise<{ data: unknown[]; error?: string }> {
  if (!(await isAdmin())) return { data: [], error: 'Unauthorized' }

  const supabase = await createClient()
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(50)

  if (error) return { data: [], error: error.message }
  return { data: data ?? [] }
}

export async function adminGetStats(): Promise<{
  totalUsers: number
  totalProfiles: number
  totalMedications: number
  totalDocuments: number
  pendingDeletions: number
  error?: string
}> {
  if (!(await isAdmin())) {
    return {
      totalUsers: 0,
      totalProfiles: 0,
      totalMedications: 0,
      totalDocuments: 0,
      pendingDeletions: 0,
      error: 'Unauthorized',
    }
  }

  const adminClient = getAdminClient()
  const supabase = await createClient()

  const [
    { data: authData },
    { count: profileCount },
    { count: medCount },
    { count: docCount },
    { count: deletionCount },
  ] = await Promise.all([
    adminClient.auth.admin.listUsers({ page: 1, perPage: 1 }),
    supabase.from('care_profiles').select('id', { count: 'exact', head: true }),
    supabase.from('medications').select('id', { count: 'exact', head: true }),
    supabase.from('documents').select('id', { count: 'exact', head: true }),
    supabase
      .from('user_deletions')
      .select('id', { count: 'exact', head: true })
      .is('cancelled_at', null),
  ])

  return {
    totalUsers: (authData as { total?: number } | undefined)?.total ?? 0,
    totalProfiles: profileCount ?? 0,
    totalMedications: medCount ?? 0,
    totalDocuments: docCount ?? 0,
    pendingDeletions: deletionCount ?? 0,
  }
}
