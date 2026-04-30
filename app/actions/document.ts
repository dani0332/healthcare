'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logAuditEvent } from '@/lib/audit-log'

const BUCKET = 'documents'
const MAX_BYTES = 10 * 1024 * 1024

const ALLOWED_CATEGORIES = [
  'general',
  'insurance',
  'prescription',
  'legal',
  'medical-record',
  'glasses-rx',
  'other',
] as const

type AllowedCategory = (typeof ALLOWED_CATEGORIES)[number]

function isAllowedCategory(value: string): value is AllowedCategory {
  return (ALLOWED_CATEGORIES as readonly string[]).includes(value)
}

function sanitizeFilename(name: string) {
  const base = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim()
  return base.slice(0, 180) || 'document'
}

const ALLOWED_SIGNATURES: Record<string, number[][]> = {
  'application/pdf': [[0x25, 0x50, 0x44, 0x46]],
  'image/jpeg': [[0xFF, 0xD8, 0xFF]],
  'image/png': [[0x89, 0x50, 0x4E, 0x47]],
  'image/gif': [[0x47, 0x49, 0x46, 0x38]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],
  'text/plain': [],
  'text/csv': [],
  'application/msword': [[0xD0, 0xCF, 0x11, 0xE0]],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [[0x50, 0x4B, 0x03, 0x04]],
}

async function validateMimeType(
  file: File,
  declaredType: string,
): Promise<boolean> {
  const signatures = ALLOWED_SIGNATURES[declaredType]
  if (signatures === undefined) return false
  if (signatures.length === 0) return true
  const buffer = await file.slice(0, 8).arrayBuffer()
  const bytes = new Uint8Array(buffer)
  return signatures.some((sig) =>
    sig.every((byte, i) => bytes[i] === byte)
  )
}

export async function uploadDocument(
  formData: FormData,
): Promise<{ error: string } | undefined> {
  const profileId = String(formData.get('profileId') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim()
  const description = String(formData.get('description') ?? '').trim()
  const category = String(formData.get('category') ?? '').trim()
  const file = formData.get('file')

  if (!profileId) {
    return { error: 'A care profile is required to upload a document.' }
  }
  if (!name) {
    return { error: 'Please enter a document name.' }
  }
  if (!isAllowedCategory(category)) {
    return { error: 'Please choose a valid category.' }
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

  const mimeValid = await validateMimeType(file, file.type)
  if (!mimeValid) {
    return { error: 'File type could not be verified. Please upload a valid PDF, image, Word document, or text file.' }
  }

  if (file.type === 'text/plain' || file.type === 'text/csv') {
    const textContent = await file.text()
    const lower = textContent.slice(0, 1024).toLowerCase()
    const suspiciousPatterns = [
      '<script', '<html', '<iframe', '<?php',
      'javascript:', 'data:text/html'
    ]
    const hasSuspicious = suspiciousPatterns.some(
      (p) => lower.includes(p)
    )
    if (hasSuspicious) {
      return { error: 'File content is not allowed.' }
    }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const safeName = sanitizeFilename(file.name)
  const storagePath = `${user.id}/${profileId}/${Date.now()}-${safeName}`

  const bytes = await file.arrayBuffer()
  const { error: uploadError } = await supabase.storage
    .from(BUCKET)
    .upload(storagePath, bytes, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    })

  if (uploadError) {
    console.error('Storage upload error:', uploadError.message)
    return {
      error:
        'We could not upload this file. Please try again. If the problem continues, contact support.',
    }
  }

  const { error: insertError } = await supabase.from('documents').insert({
    profile_id: profileId,
    uploaded_by: user.id,
    name,
    description: description || null,
    category,
    file_path: storagePath,
    file_type: file.type || null,
    file_size: file.size,
  })

  if (insertError) {
    console.error('Documents insert error:', insertError.message)
    await supabase.storage.from(BUCKET).remove([storagePath])
    return {
      error:
        'We could not save the document record. The upload was removed. Please try again.',
    }
  }

  revalidatePath('/documents')
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'upload_document',
    resourceType: 'document',
    profileId,
    metadata: { name },
  })
  return undefined
}

export async function getDocumentSignedUrl(
  documentId: string,
): Promise<{ url: string } | { error: string }> {
  const id = documentId.trim()
  if (!id) {
    return { error: 'Missing document.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: row, error } = await supabase
    .from('documents')
    .select('file_path')
    .eq('id', id)
    .single()

  if (error || !row?.file_path) {
    return { error: 'We could not find that document.' }
  }

  const { data: signed, error: signError } = await supabase.storage
    .from(BUCKET)
    .createSignedUrl(row.file_path as string, 300, {
      download: true,
    })

  if (signError || !signed?.signedUrl) {
    console.error('Signed URL error:', signError?.message)
    return { error: 'We could not create a download link. Please try again.' }
  }

  return { url: signed.signedUrl }
}

/**
 * Deletes a document. `filePath` is accepted for API compatibility but is
 * ignored — the storage path is always loaded from the database by id.
 */
export async function deleteDocument(
  documentId: string,
  filePath?: string,
): Promise<{ error: string } | undefined> {
  void filePath
  const id = documentId.trim()
  if (!id) {
    return { error: 'Missing document.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: row, error: fetchError } = await supabase
    .from('documents')
    .select('id, file_path')
    .eq('id', id)
    .single()

  if (fetchError || !row?.file_path) {
    return { error: 'We could not find that document.' }
  }

  const path = row.file_path as string

  const { error: removeError } = await supabase.storage.from(BUCKET).remove([path])
  if (removeError) {
    console.error('Storage remove error:', removeError.message)
    return { error: 'We could not delete the file from storage. Please try again.' }
  }

  const { error: deleteError } = await supabase.from('documents').delete().eq('id', id)
  if (deleteError) {
    console.error('Document delete error:', deleteError.message)
    return { error: 'We could not remove the document record. Please try again.' }
  }

  revalidatePath('/documents')
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'delete_document',
    resourceType: 'document',
    resourceId: id,
  })
  return undefined
}
