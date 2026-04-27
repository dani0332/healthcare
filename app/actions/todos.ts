'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { logAuditEvent } from '@/lib/audit-log'
import {
  type TodoPriority,
  type TodoStatus,
  type TodoRow,
} from '@/lib/todos-utils'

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

export type { TodoPriority, TodoStatus, TodoRow } from '@/lib/todos-utils'

export type UpsertTodoInput = {
  id?: string
  profileId: string
  title: string
  description: string
  priority: TodoPriority
  assignedToEmail: string
  assignedToName: string
  dueDate: string
  notifyOnComplete: boolean
}

export async function getTodos(
  profileId?: string | null,
  status?: TodoStatus | null,
): Promise<{ data: TodoRow[]; error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { data: [] }

  let query = supabase
    .from('todos')
    .select('*')
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('priority', { ascending: false })
    .order('created_at', { ascending: false })

  if (profileId) query = query.eq('profile_id', profileId)
  if (status) query = query.eq('status', status)

  const { data, error } = await query
  if (error) return { data: [], error: error.message }
  return { data: (data ?? []) as TodoRow[] }
}

export async function getOverdueTodoCount(): Promise<number> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return 0

  const today = new Date().toISOString().slice(0, 10)

  const { count } = await supabase
    .from('todos')
    .select('id', { count: 'exact', head: true })
    .lt('due_date', today)
    .in('status', ['pending', 'in_progress'])

  return count ?? 0
}

export async function upsertTodo(
  input: UpsertTodoInput,
): Promise<{ error?: string; id?: string }> {
  const title = input.title.trim()
  if (!title) return { error: 'Title is required.' }
  if (!input.profileId) return { error: 'A care profile is required.' }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }
  if (!(await assertProfileOwner(supabase, input.profileId, user.id))) {
    return { error: 'Access denied.' }
  }

  const loggedByName =
    (user.user_metadata?.full_name as string | undefined)?.trim() ||
    user.email?.trim() ||
    'Care team'

  const payload = {
    profile_id: input.profileId,
    owner_id: user.id,
    title,
    description: input.description.trim() || null,
    priority: input.priority,
    status: 'pending' as TodoStatus,
    assigned_to_email: input.assignedToEmail.trim() || null,
    assigned_to_name: input.assignedToName.trim() || null,
    assigned_by_name: loggedByName,
    due_date: input.dueDate.trim() || null,
    notify_on_complete: input.notifyOnComplete,
    updated_at: new Date().toISOString(),
  }

  if (input.id) {
    const { error } = await supabase
      .from('todos')
      .update(payload)
      .eq('id', input.id)
    if (error) return { error: error.message }
    revalidatePath('/todos')
    revalidatePath('/circle')
    await logAuditEvent({
      action: 'update_todo',
      resourceType: 'todo',
      resourceId: input.id,
      profileId: input.profileId,
    })
    return { id: input.id }
  } else {
    const { data, error } = await supabase
      .from('todos')
      .insert(payload)
      .select('id')
      .single()
    if (error) return { error: error.message }
    revalidatePath('/todos')
    revalidatePath('/circle')
    await logAuditEvent({
      action: 'create_todo',
      resourceType: 'todo',
      resourceId: data.id,
      profileId: input.profileId,
    })
    return { id: data.id }
  }
}

export async function updateTodoStatus(
  id: string,
  status: TodoStatus,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }
  const { data: todo } = await supabase
    .from('todos')
    .select('id, profile_id')
    .eq('id', id)
    .single()
  if (!todo) return { error: 'Todo not found.' }
  if (!(await assertProfileOwner(supabase, todo.profile_id, user.id))) {
    return { error: 'Access denied.' }
  }

  const completedAt = status === 'completed' ? new Date().toISOString() : null

  const { error } = await supabase
    .from('todos')
    .update({
      status,
      completed_at: completedAt,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }
  revalidatePath('/todos')
  revalidatePath('/circle')
  revalidatePath('/dashboard')
  await logAuditEvent({
    action: 'update_todo',
    resourceType: 'todo',
    resourceId: id,
  })
  return {}
}

export async function assignTodo(
  id: string,
  assignedToEmail: string,
  assignedToName: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }
  const { data: todo } = await supabase
    .from('todos')
    .select('id, profile_id')
    .eq('id', id)
    .single()
  if (!todo) return { error: 'Todo not found.' }
  if (!(await assertProfileOwner(supabase, todo.profile_id, user.id))) {
    return { error: 'Access denied.' }
  }

  const { error } = await supabase
    .from('todos')
    .update({
      assigned_to_email: assignedToEmail.trim() || null,
      assigned_to_name: assignedToName.trim() || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)

  if (error) return { error: error.message }
  revalidatePath('/todos')
  revalidatePath('/circle')
  await logAuditEvent({
    action: 'assign_todo',
    resourceType: 'todo',
    resourceId: id,
  })
  return {}
}

export async function deleteTodo(
  id: string,
): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { error: 'Please sign in again.' }
  const { data: todo } = await supabase
    .from('todos')
    .select('id, profile_id')
    .eq('id', id)
    .single()
  if (!todo) return { error: 'Todo not found.' }
  if (!(await assertProfileOwner(supabase, todo.profile_id, user.id))) {
    return { error: 'Access denied.' }
  }

  const { error } = await supabase
    .from('todos')
    .delete()
    .eq('id', id)

  if (error) return { error: error.message }
  await logAuditEvent({
    action: 'delete_todo',
    resourceType: 'todo',
    resourceId: id,
    profileId: todo.profile_id,
  })
  revalidatePath('/todos')
  revalidatePath('/circle')
  return {}
}
