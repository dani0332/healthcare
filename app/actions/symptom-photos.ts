'use server'

import { createClient } from '@/lib/supabase/server'
import { logAuditEvent } from '@/lib/audit-log'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

const BUCKET = 'symptom-photos'
const MAX_BYTES = 10 * 1024 * 1024
const SIGNED_TTL = 300

const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
])

function sanitizeFilename(name: string) {
  const base = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim()
  return base.slice(0, 180) || 'photo'
}

/**
 * Magic-byte validation (same approach as `document.ts`), using enough bytes
 * for RIFF/WEBP and HEIC/ISO-BMFF `ftyp` checks.
 */
async function validateImageMimeType(
  file: File,
  declaredType: string,
): Promise<boolean> {
  if (!ALLOWED_MIME.has(declaredType)) return false
  const buffer = await file.slice(0, 12).arrayBuffer()
  const b = new Uint8Array(buffer)
  if (declaredType === 'image/jpeg') {
    return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff
  }
  if (declaredType === 'image/png') {
    return (
      b[0] === 0x89 &&
      b[1] === 0x50 &&
      b[2] === 0x4e &&
      b[3] === 0x47
    )
  }
  if (declaredType === 'image/webp') {
    return (
      b[0] === 0x52 &&
      b[1] === 0x49 &&
      b[2] === 0x46 &&
      b[3] === 0x46 &&
      b[8] === 0x57 &&
      b[9] === 0x45 &&
      b[10] === 0x42 &&
      b[11] === 0x50
    )
  }
  if (declaredType === 'image/heic') {
    if (b.length < 12) return false
    return (
      b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70
    )
  }
  return false
}

async function hasProfileAccess(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  userId: string,
): Promise<boolean> {
  const { data: owner } = await supabase
    .from('care_profiles')
    .select('id')
    .eq('id', profileId)
    .eq('owner_id', userId)
    .single()
  if (owner) return true
  const { data: member } = await supabase
    .from('care_circle_members')
    .select('id')
    .eq('profile_id', profileId)
    .eq('user_id', userId)
    .maybeSingle()
  return Boolean(member)
}

function profileIdFromStoragePath(path: string): string | null {
  const s = path.trim()
  if (!s || s.includes('..')) return null
  const part = s.split('/').filter(Boolean)[0]
  return part ?? null
}

export async function uploadSymptomPhoto(
  file: File,
  profileId: string,
  entryId: string,
): Promise<{ path: string } | { error: string }> {
  const safeProfileId = profileId.trim()
  const safeEntryId = entryId.trim()
  if (!safeProfileId || !safeEntryId) {
    return { error: 'Profile and entry are required.' }
  }
  if (!(file instanceof File)) {
    return { error: 'Please choose a file to upload.' }
  }
  if (file.size > MAX_BYTES) {
    return { error: 'This file is too large. Maximum size is 10 MB.' }
  }
  if (file.size === 0) {
    return { error: 'This file appears to be empty.' }
  }
  if (!file.type || !ALLOWED_MIME.has(file.type)) {
    return {
      error:
        'Only JPEG, PNG, WebP, and HEIC images are allowed for symptom photos.',
    }
  }
  const mimeValid = await validateImageMimeType(file, file.type)
  if (!mimeValid) {
    return {
      error: 'File type could not be verified. Please upload a valid image.',
    }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  if (!(await hasProfileAccess(supabase, safeProfileId, user.id))) {
    return { error: 'Access denied.' }
  }

  const { data: entry, error: entryErr } = await supabase
    .from('symptom_journal')
    .select('id, profile_id')
    .eq('id', safeEntryId)
    .eq('profile_id', safeProfileId)
    .single()
  if (entryErr || !entry) {
    return { error: 'Symptom entry not found.' }
  }

  const safeName = sanitizeFilename(file.name)
  const objectPath = `${safeProfileId}/${safeEntryId}/${safeName}`

  const bytes = await file.arrayBuffer()
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(objectPath, bytes, {
      contentType: file.type,
      upsert: true,
    })
  if (uploadError) {
    console.error('symptom photo upload error:', uploadError.message)
    return { error: 'We could not upload this photo. Please try again.' }
  }

  const { error: updateError } = await supabase
    .from('symptom_journal')
    .update({ photo_path: objectPath })
    .eq('id', safeEntryId)
    .eq('profile_id', safeProfileId)
  if (updateError) {
    console.error('symptom_journal photo_path update:', updateError.message)
    await supabase.storage.from(BUCKET).remove([objectPath])
    return { error: 'Could not save the photo. Please try again.' }
  }
  await logAuditEvent({
    action: 'upload_symptom_photo',
    resourceType: 'symptom_photo',
    profileId: safeProfileId,
    metadata: { journalEntryId: safeEntryId },
  })

  revalidatePath('/symptoms')
  revalidatePath('/dashboard')
  revalidatePath('/report')
  return { path: objectPath }
}

export async function getSymptomPhotoUrl(
  path: string,
): Promise<{ url: string } | { error: string }> {
  const raw = path.trim()
  if (!raw) return { error: 'Missing file path.' }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const profileId = profileIdFromStoragePath(raw)
  if (!profileId) return { error: 'Invalid file path.' }

  if (!(await hasProfileAccess(supabase, profileId, user.id))) {
    return { error: 'Access denied.' }
  }

  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(raw, SIGNED_TTL)
  if (error || !data?.signedUrl) {
    return { error: 'Could not load the photo. Please try again.' }
  }

  await logAuditEvent({
    action: 'view_symptom_photo',
    resourceType: 'symptom_photo',
    resourceId: raw,
    profileId,
  })
  return { url: data.signedUrl }
}

export async function deleteSymptomPhoto(
  path: string,
  entryId: string,
): Promise<{ error?: string }> {
  const raw = path.trim()
  const id = entryId.trim()
  if (!raw || !id) {
    return { error: 'Missing file path or entry id.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: row, error: fetchErr } = await supabase
    .from('symptom_journal')
    .select('id, profile_id, photo_path')
    .eq('id', id)
    .single()
  if (fetchErr || !row) return { error: 'Entry not found.' }
  if ((row.photo_path as string) !== raw) {
    return { error: 'Photo does not match this entry.' }
  }

  if (!(await hasProfileAccess(supabase, row.profile_id as string, user.id))) {
    return { error: 'Access denied.' }
  }

  const { error: removeError } = await supabase.storage.from(BUCKET).remove([raw])
  if (removeError) {
    console.error('deleteSymptomPhoto storage:', removeError.message)
    return { error: 'Could not delete the file. Please try again.' }
  }

  const { error: upErr } = await supabase
    .from('symptom_journal')
    .update({ photo_path: null })
    .eq('id', id)
  if (upErr) {
    console.error('deleteSymptomPhoto journal:', upErr.message)
    return { error: 'Could not update the entry. Please try again.' }
  }

  await logAuditEvent({
    action: 'delete_symptom_photo',
    resourceType: 'symptom_photo',
    resourceId: raw,
    profileId: row.profile_id as string,
  })

  revalidatePath('/symptoms')
  revalidatePath('/dashboard')
  revalidatePath('/report')
  return {}
}
