import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getContacts } from '@/app/actions/contacts'
import { ContactsClient } from '@/components/contacts/contacts-client'
import { type ContactCategory } from '@/lib/contacts-utils'

export const dynamic = 'force-dynamic'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function ContactsPage({ searchParams }: Props) {
  const q = await searchParams
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profileRows } = await supabase
    .from('care_profiles')
    .select('id, full_name')
    .order('full_name', { ascending: true })

  const profiles = (profileRows ?? []) as { id: string; full_name: string }[]

  const profileFilter = readParam(q.profileId) ?? null
  const categoryFilter = (readParam(q.category) as ContactCategory | null) ?? null

  const { data: contacts } = await getContacts(profileFilter, categoryFilter)

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
            <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              Contacts
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Medical providers, legal advisors, care team, and more.
            </p>
          </div>
        </div>

        <ContactsClient
          initialContacts={contacts}
          profiles={profiles}
          initialProfileFilter={profileFilter}
          initialCategoryFilter={categoryFilter}
        />
      </div>
    </main>
  )
}
