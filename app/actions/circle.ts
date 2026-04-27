'use server'

import { createClient } from '@/lib/supabase/server'
import { sendInviteEmail } from '@/lib/email'
import { logAuditEvent } from '@/lib/audit-log'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient as createAdminClient } from '@supabase/supabase-js'

async function assertProfileOwner(supabase: Awaited<ReturnType<typeof createClient>>, profileId: string, userId: string) {
  const { data: profile, error } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', profileId)
    .single()
  if (error || !profile || profile.owner_id !== userId) return false
  return true
}

const ROLES = ['admin', 'editor', 'caregiver', 'viewer'] as const
export type CircleRole = (typeof ROLES)[number]

export type InviteCircleMemberInput = {
  profileId: string
  email: string
  fullName: string
  role: string
}

function isValidRole(value: string): value is CircleRole {
  return (ROLES as readonly string[]).includes(value)
}

export async function inviteCircleMember(
  input: InviteCircleMemberInput,
): Promise<{ error: string } | { success: true }> {
  const profileId = input.profileId?.trim()
  if (!profileId) {
    return { error: 'A care profile is required to send an invitation.' }
  }

  const email = input.email.trim().toLowerCase()
  if (!email) {
    return { error: 'Please enter an email address.' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'Please enter a valid email address.' }
  }

  const fullName = input.fullName.trim()
  if (!fullName) {
    return { error: 'Please enter the invitee’s full name.' }
  }

  const role = input.role.trim()
  if (!isValidRole(role)) {
    return { error: 'Please choose a valid role.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }
  if (!(await assertProfileOwner(supabase, profileId, user.id))) {
    return { error: 'Access denied.' }
  }

  const inviteExpiresAt = new Date()
  inviteExpiresAt.setHours(inviteExpiresAt.getHours() + 48)

  const { data: inviteRow, error } = await supabase
    .from('care_circle_members')
    .insert({
      profile_id: profileId,
      email,
      full_name: fullName,
      role,
      status: 'pending',
      invite_expires_at: inviteExpiresAt.toISOString(),
      invite_accepted: false,
    })
    .select('id')
    .single()

  if (error || !inviteRow) {
    console.error('Supabase care_circle_members insert error:', error?.message)
    return {
      error:
        'We could not send that invitation. Please try again. If the problem continues, contact support.',
    }
  }
  await logAuditEvent({
    action: 'invite_circle_member',
    resourceType: 'circle_member',
    profileId,
    metadata: { email: input.email, role: input.role },
  })

  const { data: profileData, error: profileError } = await supabase
    .from('care_profiles')
    .select('full_name')
    .eq('id', profileId)
    .single()

  if (profileError) {
    console.error('Supabase care_profiles fetch error:', profileError.message)
  }

  const inviterName =
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email ||
    'A KinCare member'
  const elderName = profileData?.full_name?.trim() || 'your loved one'

  const emailResult = await sendInviteEmail({
    inviteeName: fullName,
    inviteeEmail: email,
    inviterName,
    elderName,
    role,
    profileId,
    inviteToken: inviteRow.id as string,
  })

  if (emailResult?.error) {
    console.error('Invite email failed:', emailResult.error)
  }

  revalidatePath('/dashboard')
  revalidatePath('/circle')
  return { success: true }
}

export async function updateCircleMemberStatus(
  memberId: string,
  status: 'active' | 'inactive',
): Promise<{ error?: string }> {
  const id = memberId.trim()
  if (!id) return { error: 'Member ID is required.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: member, error: memberErr } = await supabase
    .from('care_circle_members')
    .select('id, profile_id, user_id')
    .eq('id', id)
    .single()

  if (memberErr || !member) return { error: 'Member not found.' }

  const { data: profile, error: profileErr } = await supabase
    .from('care_profiles')
    .select('id')
    .eq('id', member.profile_id)
    .eq('owner_id', user.id)
    .single()

  if (profileErr || !profile) return { error: 'Access denied.' }

  const { error: updateErr } = await supabase
    .from('care_circle_members')
    .update({ status })
    .eq('id', id)

  if (updateErr) {
    console.error('updateCircleMemberStatus error:', updateErr.message)
    return { error: 'Could not update member status. Please try again.' }
  }
  await logAuditEvent({
    action: 'update_circle_member',
    resourceType: 'circle_member',
    profileId: member.profile_id as string,
    metadata: { memberId: id, status },
  })

  if (status === 'inactive' && member.user_id) {
    try {
      const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
      if (serviceRoleKey && supabaseUrl) {
        const adminClient = createAdminClient(supabaseUrl, serviceRoleKey)
        await adminClient.auth.admin.signOut(member.user_id as string)
      } else {
        console.error('Force sign-out skipped: SUPABASE_SERVICE_ROLE_KEY not set')
      }
    } catch (err) {
      console.error('Force sign-out failed (non-fatal):', err)
    }
  }

  revalidatePath('/circle')
  revalidatePath('/dashboard')
  return {}
}

export async function acceptCircleInvite(
  token: string,
): Promise<{ error: string } | { success: true }> {
  const id = token.trim()
  if (!id) {
    return { error: 'This invite link is invalid.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { error: 'Please sign in to accept this invitation.' }
  }

  const userEmail = (user.email ?? '').trim().toLowerCase()
  if (!userEmail) {
    return { error: 'We could not verify your sign-in. Please try again.' }
  }

  const { data: member, error: fetchErr } = await supabase
    .from('care_circle_members')
    .select('id, email, status, user_id, invite_expires_at, invite_accepted, profile_id')
    .eq('id', id)
    .single()

  if (fetchErr || !member) {
    return { error: 'This invite link is invalid.' }
  }
  if (
    !member.invite_expires_at ||
    new Date(member.invite_expires_at as string).getTime() <= Date.now()
  ) {
    return { error: 'This invite link has expired. Please request a new invitation.' }
  }
  if (member.invite_accepted) {
    return { error: 'This invite link has already been used.' }
  }
  if (member.user_id) {
    return { error: 'This invite link has already been used.' }
  }
  const rowEmail = (member.email as string).trim().toLowerCase()
  if (rowEmail !== userEmail) {
    return {
      error:
        'This invitation was sent to a different email address. Please sign in with the invited email.',
    }
  }
  if (member.status !== 'pending') {
    return { error: 'This invite link is invalid.' }
  }

  const { error: updateErr } = await supabase
    .from('care_circle_members')
    .update({
      user_id: user.id,
      status: 'active',
      invite_accepted: true,
    })
    .eq('id', id)

  if (updateErr) {
    console.error('acceptCircleInvite update error:', updateErr.message)
    return { error: 'We could not accept this invitation. Please try again or contact support.' }
  }
  await logAuditEvent({
    action: 'accept_circle_invite',
    resourceType: 'circle_member',
    metadata: { memberId: id },
  })

  revalidatePath('/circle')
  revalidatePath('/dashboard')
  revalidatePath('/accept-invite')
  revalidatePath(`/profile/${(member as { profile_id: string }).profile_id}`)
  return { success: true }
}
