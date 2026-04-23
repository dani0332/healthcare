import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getTodos } from '@/app/actions/todos'
import { TodosClient } from '@/components/todos/todos-client'

export const dynamic = 'force-dynamic'

export default async function TodosPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profileRows } = await supabase
    .from('care_profiles')
    .select('id, full_name')
    .order('full_name', { ascending: true })

  const profiles = (profileRows ?? []) as { id: string; full_name: string }[]

  const profileIds = profiles.map((p) => p.id)

  const { data: memberRows } = await supabase
    .from('care_circle_members')
    .select('email, full_name, status')
    .in('profile_id', profileIds.length > 0 ? profileIds : ['none'])
    .eq('status', 'active')

  const seen = new Set<string>()
  const circleMembers = (memberRows ?? [])
    .filter((m) => { if (seen.has(m.email)) return false; seen.add(m.email); return true })
    .map((m) => ({ email: m.email as string, full_name: m.full_name as string }))

  const { data: todos } = await getTodos()

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
            <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              To-Dos
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Coordinate tasks across your care circle.
            </p>
          </div>
        </div>

        <TodosClient
          initialTodos={todos}
          profiles={profiles}
          circleMembers={circleMembers}
        />
      </div>
    </main>
  )
}
