'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logAuditEvent } from '@/lib/audit-log'

const BUCKET = 'profile-photos'
const MAX_SIZE = 2 * 1024 * 1024 // 2MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export async function uploadProfilePhoto(
  formData: FormData,
): Promise<{ url?: string; error?: string }> {
  const profileId = (formData.get('profileId') as string)?.trim()
  const file = formData.get('photo') as File | null

  if (!profileId) return { error: 'Profile ID is required.' }
  if (!file || !(file instanceof File)) return { error: 'Please select a photo.' }
  if (file.size === 0) return { error: 'The selected file is empty.' }
  if (file.size > MAX_SIZE) return { error: 'Photo must be under 2MB.' }
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { error: 'Only JPEG, PNG, and WebP images are allowed.' }
  }

  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id, owner_id, photo_url')
    .eq('id', profileId)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'You do not have access to this profile.' }

  // Remove old photo if one exists
  if (profile.photo_url) {
    const oldPath = (profile.photo_url as string)
      .split(`${BUCKET}/`)[1]
      ?.split('?')[0]
    if (oldPath) {
      await supabase.storage.from(BUCKET).remove([oldPath])
    }
  }

  const ext = file.type === 'image/png' ? 'png'
    : file.type === 'image/webp' ? 'webp'
    : 'jpg'
  const storagePath = `${user.id}/${profileId}/avatar-${Date.now()}.${ext}`

  const arrayBuffer = await file.arrayBuffer()
  const { error: uploadErr } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, arrayBuffer, {
      contentType: file.type,
      upsert: true,
    })

  if (uploadErr) {
    console.error('profile photo upload error:', uploadErr.message)
    return { error: 'Could not upload photo. Please try again.' }
  }

  // Generate a long-lived signed URL (1 year)
  const { data: signedData, error: signedErr } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, 60 * 60 * 24 * 365)

  if (signedErr || !signedData?.signedUrl) {
    await supabase.storage.from(BUCKET).remove([storagePath])
    return { error: 'Could not generate photo URL. Please try again.' }
  }

  const { error: updateErr } = await supabase
    .from('care_profiles')
    .update({ photo_url: storagePath })
    .eq('id', profileId)

  if (updateErr) {
    await supabase.storage.from(BUCKET).remove([storagePath])
    return { error: 'Could not save photo. Please try again.' }
  }

  revalidatePath(`/profile/${profileId}`)
  revalidatePath(`/profile/${profileId}/edit`)
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'upload_profile_photo',
    resourceType: 'profile',
    resourceId: profileId,
    profileId,
  })
  return { url: signedData.signedUrl }
}

export async function getProfilePhotoUrl(
  storagePath: string | null,
): Promise<string | null> {
  if (!storagePath) return null

  const supabase = await createClient()
  const { data, error } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(storagePath, 60 * 60) // 1 hour

  if (error || !data?.signedUrl) return null
  return data.signedUrl
}

export async function deleteProfilePhoto(
  profileId: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user }, error: authErr } = await supabase.auth.getUser()
  if (authErr || !user) return { error: 'Please sign in again.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id, owner_id, photo_url')
    .eq('id', profileId)
    .single()

  if (profileErr || !profile || profile.owner_id !== user.id)
    return { error: 'Access denied.' }

  if (profile.photo_url) {
    await supabase.storage.from(BUCKET).remove([profile.photo_url as string])
  }

  const { error: updateErr } = await supabase
    .from('care_profiles')
    .update({ photo_url: null })
    .eq('id', profileId)

  if (updateErr) return { error: 'Could not remove photo.' }

  revalidatePath(`/profile/${profileId}`)
  revalidatePath(`/profile/${profileId}/edit`)
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'delete_profile_photo',
    resourceType: 'profile',
    resourceId: profileId,
    profileId,
  })
  return {}
}
