'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { logAuditEvent } from '@/lib/audit-log'

async function assertProfileOwner(
  supabase: Awaited<ReturnType<typeof createClient>>,
  profileId: string,
  userId: string
) {
  const { data: profile, error } = await supabase
    .from('care_profiles')
    .select('id, owner_id')
    .eq('id', profileId)
    .single()
  if (error || !profile || profile.owner_id !== userId) return false
  return true
}

const CATEGORIES = [
  'insurance',
  'prescription',
  'utility',
  'medical',
  'subscription',
  'other',
] as const

const RECURRENCES = ['weekly', 'monthly', 'quarterly', 'annually'] as const

const STATUSES = ['due', 'paid', 'overdue'] as const

type Category = (typeof CATEGORIES)[number]
type Recurrence = (typeof RECURRENCES)[number]
type BillStatus = (typeof STATUSES)[number]

function isCategory(v: string): v is Category {
  return (CATEGORIES as readonly string[]).includes(v)
}

function isRecurrence(v: string): v is Recurrence {
  return (RECURRENCES as readonly string[]).includes(v)
}

function isStatus(v: string): v is BillStatus {
  return (STATUSES as readonly string[]).includes(v)
}

export type CreateBillInput = {
  profileId: string
  name: string
  category: string
  amount: string
  dueDate: string
  isRecurring: boolean
  recurrence: string
  notes: string
}

export async function createBill(input: CreateBillInput): Promise<{ error: string } | undefined> {
  const profileId = input.profileId?.trim()
  const name = input.name?.trim()
  const category = input.category?.trim()
  const dueDate = input.dueDate?.trim()
  const notes = input.notes?.trim() ?? ''

  if (!profileId) {
    return { error: 'A care profile is required to add a bill.' }
  }
  if (!name) {
    return { error: 'Please enter a bill name.' }
  }
  if (!category || !isCategory(category)) {
    return { error: 'Please choose a valid category.' }
  }
  if (!dueDate) {
    return { error: 'Please choose a due date.' }
  }

  let amountNum: number | null = null
  const amountRaw = input.amount?.trim() ?? ''
  if (amountRaw) {
    const n = Number.parseFloat(amountRaw)
    if (Number.isNaN(n) || n < 0) {
      return { error: 'Please enter a valid amount, or leave it blank.' }
    }
    amountNum = Math.round(n * 100) / 100
  }

  const isRecurring = Boolean(input.isRecurring)
  let recurrence: string | null = null
  if (isRecurring) {
    const r = input.recurrence?.trim() ?? ''
    if (!r || !isRecurrence(r)) {
      return { error: 'Please choose how often this bill repeats.' }
    }
    recurrence = r
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }
  if (!(await assertProfileOwner(supabase, input.profileId, user.id))) {
    return { error: 'Access denied.' }
  }

  const { error } = await supabase.from('bills').insert({
    profile_id: profileId,
    name,
    category,
    amount: amountNum,
    due_date: dueDate,
    is_recurring: isRecurring,
    recurrence,
    status: 'due',
    notes: notes || null,
    paid_date: null,
  })

  if (error) {
    console.error('Supabase bills insert error:', error.message)
    return {
      error:
        'We could not save this bill. Please check the details and try again.',
    }
  }
  await logAuditEvent({
    action: 'create_bill',
    resourceType: 'bill',
    profileId: input.profileId,
    metadata: { name: input.name, amount: input.amount },
  })

  revalidatePath('/bills')
  revalidatePath('/dashboard')
  return undefined
}

export type UpdateBillStatusInput = {
  billId: string
  status: string
  paidDate: string
}

export async function updateBillStatus(
  input: UpdateBillStatusInput,
): Promise<{ error: string } | undefined> {
  const billId = input.billId?.trim()
  const status = input.status?.trim()
  const paidDateRaw = input.paidDate?.trim() ?? ''

  if (!billId) {
    return { error: 'Missing bill.' }
  }
  if (!status || !isStatus(status)) {
    return { error: 'Invalid status.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }
  const { data: bill } = await supabase
    .from('bills')
    .select('id, profile_id')
    .eq('id', billId)
    .single()
  if (!bill) return { error: 'Bill not found.' }
  if (!(await assertProfileOwner(supabase, bill.profile_id, user.id))) {
    return { error: 'Access denied.' }
  }

  const paid_date =
    status === 'paid' ? (paidDateRaw || new Date().toISOString().slice(0, 10)) : null

  const { error } = await supabase
    .from('bills')
    .update({
      status,
      paid_date,
    })
    .eq('id', billId)

  if (error) {
    console.error('Supabase bills update error:', error.message)
    return { error: 'We could not update this bill. Please try again.' }
  }
  await logAuditEvent({
    action: 'update_bill',
    resourceType: 'bill',
    resourceId: billId,
    profileId: bill.profile_id,
    metadata: { status: input.status },
  })

  revalidatePath('/bills')
  revalidatePath('/dashboard')
  return undefined
}

export async function deleteBill(billId: string): Promise<{ error: string } | undefined> {
  const id = billId?.trim()
  if (!id) {
    return { error: 'Missing bill.' }
  }

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }
  const { data: bill } = await supabase
    .from('bills')
    .select('id, profile_id')
    .eq('id', id)
    .single()
  if (!bill) return { error: 'Bill not found.' }
  if (!(await assertProfileOwner(supabase, bill.profile_id, user.id))) {
    return { error: 'Access denied.' }
  }

  const { error } = await supabase.from('bills').delete().eq('id', id)
  if (error) {
    console.error('Supabase bills delete error:', error.message)
    return { error: 'We could not delete this bill. Please try again.' }
  }
  await logAuditEvent({
    action: 'delete_bill',
    resourceType: 'bill',
    resourceId: id,
    profileId: bill.profile_id,
  })

  revalidatePath('/bills')
  revalidatePath('/dashboard')
  return undefined
}
