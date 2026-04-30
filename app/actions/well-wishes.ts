'use server'

import { createClient } from '@/lib/supabase/server'
import { nanoid } from 'nanoid'
import { logAuditEvent } from '@/lib/audit-log'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  return { supabase, user }
}

async function getMembershipRole(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  userId: string,
): Promise<string | null> {
  const { data } = await supabase
    .from('care_circle_members')
    .select('role')
    .eq('profile_id', profileId)
    .eq('user_id', userId)
    .single()
  if (data?.role) return data.role as string

  const { data: owner } = await supabase
    .from('care_profiles')
    .select('id')
    .eq('id', profileId)
    .eq('owner_id', userId)
    .single()
  return owner ? 'admin' : null
}

function slugPart(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export async function submitWellWish(
  profileId: string,
  senderName: string,
  senderEmail: string | undefined,
  message: string,
  website?: string,
): Promise<{ success?: true; error?: string }> {
  const safeProfileId = profileId.trim()
  const safeSender = senderName.trim()
  const safeEmail = senderEmail?.trim() || null
  const safeMessage = message.trim()
  if (website && website.trim() !== '') {
    return { success: true }
  }

  const supabase = await createClient()
  const oneHourAgo = new Date(
    Date.now() - 60 * 60 * 1000
  ).toISOString()
  const { count } = await supabase
    .from('well_wishes')
    .select('id', { count: 'exact', head: true })
    .eq('profile_id', safeProfileId)
    .gte('created_at', oneHourAgo)
  if ((count ?? 0) >= 10) {
    return { error: 'Too many submissions. Please try again later.' }
  }

  if (!safeProfileId) return { error: 'Profile is required.' }
  if (!safeSender) return { error: 'Sender name is required.' }
  if (!safeMessage) return { error: 'Message is required.' }
  if (safeMessage.length > 500) return { error: 'Message must be 500 characters or fewer.' }

  const { data: profile } = await supabase
    .from('care_profiles')
    .select('id')
    .eq('id', safeProfileId)
    .single()
  if (!profile) return { error: 'Profile not found.' }

  const { data: visibility } = await supabase
    .from('qr_visibility')
    .select('well_wishes_enabled')
    .eq('profile_id', safeProfileId)
    .single()
  if (!visibility?.well_wishes_enabled) return { error: 'Well-wishes page is not enabled.' }

  const { error } = await supabase.from('well_wishes').insert({
    profile_id: safeProfileId,
    sender_name: safeSender,
    sender_email: safeEmail,
    message: safeMessage,
    status: 'pending',
  })
  if (error) return { error: error.message }

  return { success: true }
}

export async function moderateWellWish(
  wishId: string,
  action: 'approved' | 'rejected',
): Promise<{ error?: string }> {
  const id = wishId.trim()
  if (!id) return { error: 'Wish id is required.' }

  const { supabase, user } = await requireUser()
  const { data: wish, error: wishErr } = await supabase
    .from('well_wishes')
    .select('id, profile_id')
    .eq('id', id)
    .single()
  if (wishErr || !wish) return { error: 'Well wish not found.' }

  const role = await getMembershipRole(supabase, wish.profile_id as string, user.id)
  if (role !== 'admin') return { error: 'Admin access required.' }

  const { error } = await supabase
    .from('well_wishes')
    .update({
      status: action,
      reviewed_by: user.id,
      reviewed_at: new Date().toISOString(),
    })
    .eq('id', id)
  if (error) return { error: error.message }

  await logAuditEvent({
    action: 'moderate_well_wish',
    resourceType: 'well_wish',
    resourceId: id,
    profileId: wish.profile_id as string,
    metadata: { action },
  })
  revalidatePath('/care-feed')
  return {}
}

export async function getWellWishes(
  profileId: string,
  status?: 'pending' | 'approved' | 'rejected',
): Promise<{ data: unknown[]; error?: string }> {
  const safeProfileId = profileId.trim()
  if (!safeProfileId) return { data: [], error: 'Profile is required.' }

  const { supabase, user } = await requireUser()
  const role = await getMembershipRole(supabase, safeProfileId, user.id)
  if (role !== 'admin') return { data: [], error: 'Admin access required.' }

  let query = supabase
    .from('well_wishes')
    .select('*')
    .eq('profile_id', safeProfileId)
    .order('created_at', { ascending: false })
  if (status) query = query.eq('status', status)

  const { data, error } = await query
  if (error) return { data: [], error: error.message }

  await logAuditEvent({
    action: 'view_well_wishes',
    resourceType: 'well_wish',
    profileId: safeProfileId,
    metadata: { status: status ?? 'all' },
  })
  return { data: data ?? [] }
}

export async function toggleWellWishesPage(
  profileId: string,
  enabled: boolean,
): Promise<{ slug?: string; error?: string }> {
  const safeProfileId = profileId.trim()
  if (!safeProfileId) return { error: 'Profile is required.' }

  const { supabase, user } = await requireUser()
  const role = await getMembershipRole(supabase, safeProfileId, user.id)
  if (role !== 'admin') return { error: 'Admin access required.' }

  const { data: row, error: rowErr } = await supabase
    .from('qr_visibility')
    .select('public_slug')
    .eq('profile_id', safeProfileId)
    .single()
  if (rowErr) return { error: rowErr.message }

  let slug = row?.public_slug as string | null
  if (enabled && !slug) {
    const { data: profile } = await supabase
      .from('care_profiles')
      .select('full_name')
      .eq('id', safeProfileId)
      .single()
    const parts = ((profile?.full_name as string | undefined) ?? 'care profile')
      .trim()
      .split(/\s+/)
      .filter(Boolean)
    const firstName = slugPart(parts[0] ?? 'care')
    const lastName = slugPart(parts[parts.length - 1] ?? 'profile')
    slug = `${firstName}-${lastName}-${nanoid(10).toLowerCase()}`
  }

  const { error } = await supabase
    .from('qr_visibility')
    .upsert(
      {
        profile_id: safeProfileId,
        well_wishes_enabled: enabled,
        public_slug: slug,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'profile_id' },
    )
  if (error) return { error: error.message }
  await logAuditEvent({
    action: 'update_well_wishes_settings',
    resourceType: 'well_wish',
    profileId: safeProfileId,
    metadata: { enabled },
  })

  revalidatePath('/qr-card')
  return { slug: slug ?? undefined }
}
