'use server'

import { createClient } from '@/lib/supabase/server'
import { logAuditEvent, type AuditAction } from '@/lib/audit-log'
import { redirect } from 'next/navigation'

const MAX_CONTENT = 1000

type MemberRecord = {
  id: string
  role: string | null
}

export type FeedNote = {
  id: string
  profile_id: string
  parent_id: string | null
  depth: number
  is_pinned: boolean
  is_deleted: boolean
  author_id: string
  author_name: string | null
  content: string
  created_at: string
  updated_at: string | null
  author_role: string | null
}

async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

async function getMembership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  userId: string,
): Promise<MemberRecord | null> {
  const { data } = await supabase
    .from('care_circle_members')
    .select('id, role')
    .eq('profile_id', profileId)
    .eq('user_id', userId)
    .single()
  if (data) return data as MemberRecord

  const { data: owner } = await supabase
    .from('care_profiles')
    .select('id')
    .eq('id', profileId)
    .eq('owner_id', userId)
    .single()
  if (!owner) return null
  return { id: owner.id as string, role: 'admin' }
}

async function requireMembership(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  userId: string,
) {
  const membership = await getMembership(supabase, profileId, userId)
  if (!membership) return null
  return membership
}

export async function createNote(
  profileId: string,
  content: string,
  parentId?: string,
): Promise<{ data?: FeedNote; error?: string }> {
  const safeProfileId = profileId?.trim()
  const safeContent = content?.trim() ?? ''
  const safeParentId = parentId?.trim() || null

  if (!safeProfileId) {
    return { error: 'A care profile is required to post a note.' }
  }
  if (!safeContent) {
    return { error: 'Please write something before posting.' }
  }
  if (safeContent.length > MAX_CONTENT) {
    return { error: `Notes can be at most ${MAX_CONTENT} characters.` }
  }

  const { supabase, user } = await requireUser()
  const membership = await requireMembership(supabase, safeProfileId, user.id)
  if (!membership) return { error: 'Access denied.' }

  let depth = 0
  if (safeParentId) {
    const { data: parent, error: parentError } = await supabase
      .from('notes')
      .select('id, profile_id, depth')
      .eq('id', safeParentId)
      .single()
    if (parentError || !parent) return { error: 'Parent post not found.' }
    if ((parent.profile_id as string) !== safeProfileId) return { error: 'Parent post not in this profile.' }
    if ((parent.depth as number) >= 6) return { error: 'Maximum reply depth reached.' }
    depth = (parent.depth as number) + 1
  }
  const authorName =
    (user.user_metadata?.full_name as string | undefined) ??
    (user.user_metadata?.display_name as string | undefined) ??
    (user.user_metadata?.name as string | undefined) ??
    user.email ??
    null

  const { data: inserted, error } = await supabase
    .from('notes')
    .insert({
      profile_id: safeProfileId,
      author_id: user.id,
      author_name: authorName,
      content: safeContent,
      parent_id: safeParentId,
      depth,
      is_pinned: false,
      is_deleted: false,
    })
    .select('id, profile_id, parent_id, depth, is_pinned, is_deleted, author_id, author_name, content, created_at, updated_at')
    .single()
  console.log('[createNote] supabase response:', { data: inserted, error })

  if (error || !inserted) {
    console.error('Supabase notes insert error:', error?.message)
    return { error: error?.message ?? JSON.stringify(error) }
  }

  await logAuditEvent({
    action: 'create_care_feed',
    resourceType: 'care_feed',
    resourceId: inserted.id as string,
    profileId: safeProfileId,
  })

  return {
    data: {
      ...(inserted as Omit<FeedNote, 'author_role'>),
      author_role: membership.role,
    },
  }
}

export async function deleteNote(
  noteId: string,
): Promise<{ error?: string }> {
  const id = noteId.trim()
  if (!id) {
    return { error: 'Missing note information.' }
  }

  const { supabase, user } = await requireUser()
  const { data: row, error: fetchError } = await supabase
    .from('notes')
    .select('id, profile_id, author_id')
    .eq('id', id)
    .single()

  if (fetchError || !row) {
    return { error: 'That note could not be found.' }
  }
  if ((row.author_id as string) !== user.id) {
    return { error: 'You can only delete your own notes.' }
  }

  const membership = await requireMembership(supabase, row.profile_id as string, user.id)
  if (!membership) {
    return { error: 'Access denied.' }
  }

  const { error: updateError } = await supabase
    .from('notes')
    .update({
      is_deleted: true,
      is_pinned: false,
      content: '[This post was removed]',
    })
    .eq('id', id)

  if (updateError) {
    console.error('Supabase notes soft delete error:', updateError.message)
    return { error: 'We could not delete that note. Please try again.' }
  }

  await logAuditEvent({
    action: 'delete_care_feed',
    resourceType: 'care_feed',
    resourceId: id,
    profileId: row.profile_id as string,
  })

  return {}
}

export async function pinNote(
  noteId: string,
  profileId: string,
): Promise<{ error?: string }> {
  const id = noteId.trim()
  const safeProfileId = profileId.trim()
  if (!id || !safeProfileId) return { error: 'Missing note information.' }

  const { supabase, user } = await requireUser()
  const membership = await requireMembership(supabase, safeProfileId, user.id)
  if (!membership || membership.role !== 'admin') return { error: 'Admin access required.' }

  const { data: note, error: noteError } = await supabase
    .from('notes')
    .select('id, profile_id, is_pinned')
    .eq('id', id)
    .single()
  if (noteError || !note || (note.profile_id as string) !== safeProfileId) {
    return { error: 'Note not found.' }
  }
  const pinned = !(note.is_pinned as boolean)

  const { error: updateError } = await supabase
    .from('notes')
    .update({ is_pinned: pinned })
    .eq('id', id)
  if (updateError) return { error: updateError.message }
  await logAuditEvent({
    action: 'pin_care_feed',
    resourceType: 'care_feed',
    resourceId: id,
    profileId: note.profile_id as string,
    metadata: { isPinned: pinned },
  })

  return {}
}

export async function getNotes(
  profileId: string,
): Promise<{ data: FeedNote[]; error?: string }> {
  const safeProfileId = profileId.trim()
  if (!safeProfileId) return { data: [], error: 'Profile is required.' }

  const { supabase, user } = await requireUser()
  const membership = await requireMembership(supabase, safeProfileId, user.id)
  if (!membership) return { data: [], error: 'Access denied.' }

  const { data: notes, error } = await supabase
    .from('notes')
    .select('id, profile_id, parent_id, depth, is_pinned, is_deleted, author_id, author_name, content, created_at, updated_at')
    .eq('profile_id', safeProfileId)
    .order('is_pinned', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) return { data: [], error: error.message }

  const authorIds = Array.from(new Set((notes ?? []).map((n) => n.author_id as string).filter(Boolean)))
  const roleByUser = new Map<string, string | null>()
  if (authorIds.length > 0) {
    const { data: members } = await supabase
      .from('care_circle_members')
      .select('user_id, role')
      .eq('profile_id', safeProfileId)
      .in('user_id', authorIds)
    for (const m of members ?? []) {
      roleByUser.set((m as { user_id: string }).user_id, (m as { role: string | null }).role)
    }
  }

  const { data: ownerRow } = await supabase
    .from('care_profiles')
    .select('owner_id')
    .eq('id', safeProfileId)
    .single()
  if (ownerRow?.owner_id) {
    roleByUser.set(ownerRow.owner_id as string, 'admin')
  }

  await logAuditEvent({
    action: 'view_care_feed',
    resourceType: 'care_feed',
    profileId: safeProfileId,
  })

  const out: FeedNote[] = (notes ?? []).map((n) => ({
    ...(n as Omit<FeedNote, 'author_role'>),
    author_role: roleByUser.get((n as { author_id: string }).author_id) ?? null,
  }))
  return { data: out }
}

export async function editNote(
  noteId: string,
  content: string,
): Promise<{ error?: string }> {
  const id = noteId.trim()
  const safeContent = content.trim()
  if (!id) return { error: 'Missing note ID.' }
  if (!safeContent) return { error: 'Note content cannot be empty.' }
  if (safeContent.length > MAX_CONTENT) {
    return { error: `Notes can be at most ${MAX_CONTENT} characters.` }
  }

  const { supabase, user } = await requireUser()
  const { data: row, error: fetchError } = await supabase
    .from('notes')
    .select('id, profile_id, author_id, is_deleted')
    .eq('id', id)
    .single()

  if (fetchError || !row) return { error: 'Note not found.' }
  if ((row.author_id as string) !== user.id) {
    return { error: 'You can only edit your own notes.' }
  }
  if (row.is_deleted) return { error: 'Deleted notes cannot be edited.' }

  const membership = await requireMembership(supabase, row.profile_id as string, user.id)
  if (!membership) return { error: 'Access denied.' }

  const { error: updateError } = await supabase
    .from('notes')
    .update({
      content: safeContent,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (updateError) {
    console.error('editNote update error:', updateError.message)
    return { error: 'Could not save your edit. Please try again.' }
  }

  await logAuditEvent({
    action: 'edit_care_feed' as AuditAction,
    resourceType: 'care_feed',
    resourceId: id,
    profileId: row.profile_id as string,
  })

  return {}
}
