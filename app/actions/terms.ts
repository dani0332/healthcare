'use server'

import { createClient } from '@/lib/supabase/server'
import { headers } from 'next/headers'
import { logAuditEvent } from '@/lib/audit-log'
import { CURRENT_TERMS_VERSION } from '@/lib/terms-version'

export async function hasAcceptedCurrentTerms(): Promise<boolean> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return false

  const { data } = await supabase
    .from('terms_acceptances')
    .select('id')
    .eq('user_id', user.id)
    .eq('terms_version', CURRENT_TERMS_VERSION)
    .single()

  return !!data
}

export async function acceptTerms(): Promise<{ 
  error?: string 
}> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Unauthorized' }

  // Check if already accepted
  const alreadyAccepted = await hasAcceptedCurrentTerms()
  if (alreadyAccepted) return {}

  // Get request metadata for legal audit trail
  const headersList = await headers()
  const ipAddress = headersList.get('x-forwarded-for') ?? 
    headersList.get('x-real-ip') ?? 
    null
  const userAgent = headersList.get('user-agent') ?? null

  const { error } = await supabase
    .from('terms_acceptances')
    .insert({
      user_id: user.id,
      terms_version: CURRENT_TERMS_VERSION,
      ip_address: ipAddress,
      user_agent: userAgent,
    })

  if (error) {
    console.error('terms_acceptances insert:', error.message)
    return { error: 'Could not record your acceptance. Please try again.' }
  }

  await logAuditEvent({
    action: 'accept_terms',
    resourceType: 'auth',
    metadata: { 
      terms_version: CURRENT_TERMS_VERSION,
    },
  })

  return {}
}
