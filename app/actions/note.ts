'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

const MAX_CONTENT = 1000

export type CreateNoteInput = {
  profileId: string
  content: string
}

export async function createNote(input: CreateNoteInput): Promise<{ error: string } | undefined> {
  const profileId = input.profileId?.trim()
  const content = input.content?.trim() ?? ''

  if (!profileId) {
    return { error: 'A care profile is required to post a note.' }
  }
  if (!content) {
    return { error: 'Please write something before posting.' }
  }
  if (content.length > MAX_CONTENT) {
    return { error: `Notes can be at most ${MAX_CONTENT} characters.` }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const fullName =
    typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : ''
  const authorName = fullName || user.email || 'Care Team Member'

  const { error } = await supabase.from('notes').insert({
    profile_id: profileId,
    author_id: user.id,
    author_name: authorName,
    content,
  })

  if (error) {
    console.error('Supabase notes insert error:', error.message)
    return {
      error:
        'We could not post your note. Please try again. If the problem continues, contact support.',
    }
  }

  revalidatePath('/notes')
  revalidatePath('/dashboard')
  return undefined
}

export async function deleteNote(
  noteId: string,
  authorId: string,
): Promise<{ error: string } | undefined> {
  const id = noteId.trim()
  const claimedAuthor = authorId.trim()

  if (!id || !claimedAuthor) {
    return { error: 'Missing note information.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  if (user.id !== claimedAuthor) {
    return { error: 'You can only delete your own notes.' }
  }

  const { data: row, error: fetchError } = await supabase
    .from('notes')
    .select('id, author_id')
    .eq('id', id)
    .single()

  if (fetchError || !row) {
    return { error: 'That note could not be found.' }
  }

  if (row.author_id !== user.id) {
    return { error: 'You can only delete your own notes.' }
  }

  const { error: deleteError } = await supabase.from('notes').delete().eq('id', id)
  if (deleteError) {
    console.error('Supabase notes delete error:', deleteError.message)
    return { error: 'We could not delete that note. Please try again.' }
  }

  revalidatePath('/notes')
  revalidatePath('/dashboard')
  return undefined
}
