'use server'

import { createClient } from '@/lib/supabase/server'
import { sendInviteEmail } from '@/lib/email'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createClient as createAdminClient } from '@supabase/supabase-js'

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

  const { error } = await supabase.from('care_circle_members').insert({
    profile_id: profileId,
    email,
    full_name: fullName,
    role,
    status: 'pending',
  })

  if (error) {
    console.error('Supabase care_circle_members insert error:', error.message)
    return {
      error:
        'We could not send that invitation. Please try again. If the problem continues, contact support.',
    }
  }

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
