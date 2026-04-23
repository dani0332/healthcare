'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { type ContactCategory, CATEGORY_LABELS } from '@/lib/contacts-utils'
import { logAuditEvent } from '@/lib/audit-log'

export type { ContactCategory } from '@/lib/contacts-utils'

export type ContactRow = {
  id: string
  owner_id: string
  profile_id: string | null
  category: ContactCategory
  first_name: string
  last_name: string | null
  organization: string | null
  title: string | null
  email: string | null
  phone: string | null
  phone_alt: string | null
  address: string | null
  city: string | null
  state: string | null
  zip: string | null
  notes: string | null
  is_favorite: boolean
  created_at: string
  updated_at: string
}

export type UpsertContactInput = {
  id?: string
  profileId?: string | null
  category: ContactCategory
  firstName: string
  lastName: string
  organization: string
  title: string
  email: string
  phone: string
  phoneAlt: string
  address: string
  city: string
  state: string
  zip: string
  notes: string
  isFavorite: boolean
}

export async function getContacts(
  profileId?: string | null,
  category?: ContactCategory | null,
): Promise<{ data: ContactRow[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [] }

  let query = supabase
    .from('contacts')
    .select('*')
    .eq('owner_id', user.id)
    .order('is_favorite', { ascending: false })
    .order('first_name', { ascending: true })

  if (profileId) {
    query = query.eq('profile_id', profileId)
  }
  if (category) {
    query = query.eq('category', category)
  }

  const { data, error } = await query
  if (error) return { data: [], error: error.message }
  return { data: (data ?? []) as ContactRow[] }
}

export async function upsertContact(
  input: UpsertContactInput,
): Promise<{ error?: string; id?: string }> {
  const firstName = input.firstName.trim()
  if (!firstName) return { error: 'First name is required.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const payload = {
    owner_id: user.id,
    profile_id: input.profileId?.trim() || null,
    category: input.category,
    first_name: firstName,
    last_name: input.lastName.trim() || null,
    organization: input.organization.trim() || null,
    title: input.title.trim() || null,
    email: input.email.trim() || null,
    phone: input.phone.trim() || null,
    phone_alt: input.phoneAlt.trim() || null,
    address: input.address.trim() || null,
    city: input.city.trim() || null,
    state: input.state.trim() || null,
    zip: input.zip.trim() || null,
    notes: input.notes.trim() || null,
    is_favorite: input.isFavorite,
    updated_at: new Date().toISOString(),
  }

  if (input.id) {
    const { error } = await supabase
      .from('contacts')
      .update(payload)
      .eq('id', input.id)
      .eq('owner_id', user.id)
    if (error) return { error: error.message }
    revalidatePath('/contacts')
    await logAuditEvent({
      action: 'update_contact',
      resourceType: 'contact',
      resourceId: input.id,
      profileId: payload.profile_id ?? undefined,
    })
    return { id: input.id }
  } else {
    const { data, error } = await supabase
      .from('contacts')
      .insert(payload)
      .select('id')
      .single()
    if (error) return { error: error.message }
    revalidatePath('/contacts')
    await logAuditEvent({
      action: 'create_contact',
      resourceType: 'contact',
      resourceId: data.id,
      profileId: payload.profile_id ?? undefined,
    })
    return { id: data.id }
  }
}

export async function deleteContact(
  id: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const { error } = await supabase
    .from('contacts')
    .delete()
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/contacts')
  await logAuditEvent({
    action: 'delete_contact',
    resourceType: 'contact',
    resourceId: id,
  })
  return {}
}

export async function toggleFavorite(
  id: string,
  isFavorite: boolean,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }

  const { error } = await supabase
    .from('contacts')
    .update({ is_favorite: isFavorite, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('owner_id', user.id)

  if (error) return { error: error.message }
  revalidatePath('/contacts')
  return {}
}
