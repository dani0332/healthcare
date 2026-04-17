import { redirect } from 'next/navigation'
import { completeOnboarding } from '@/app/actions/auth'
import { createClient } from '@/lib/supabase/server'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function firstNameFromUser(meta: Record<string, unknown> | undefined, email: string | null) {
  const fullName =
    typeof meta?.full_name === 'string'
      ? meta.full_name
      : typeof meta?.name === 'string'
        ? meta.name
        : ''
  const first = fullName.trim().split(/\s+/)[0]
  if (first) return first
  return email?.split('@')[0] || 'there'
}

function statusBadge(done: boolean) {
  return done ? (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4EE] text-[#2d5c3d]">✓</span>
  ) : (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eef0f2] text-[#8A9A8D]">-</span>
  )
}

export default async function OnboardingCompletePage({ searchParams }: Props) {
  const params = await searchParams
  const profileState = readParam(params.profile) === 'created'
  const medicationState = readParam(params.medication) === 'created'
  const circleState = readParam(params.circle) === 'invited'
  const profileId = readParam(params.profileId)?.trim() ?? ''

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const meta = (user.user_metadata as Record<string, unknown> | undefined) ?? undefined
  const firstName = firstNameFromUser(meta, user.email ?? null)

  let elderName = "your loved one's"
  if (profileId) {
    const { data: profile } = await supabase
      .from('care_profiles')
      .select('full_name')
      .eq('id', profileId)
      .single()
    const value = (profile?.full_name as string | undefined)?.trim()
    if (value) elderName = `${value}'s`
  }

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[640px]">
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-[#EBF4EE] p-1">
            <div className="onboarding-checkmark h-full w-full rounded-full border-2 border-[#7BAE8A]" />
          </div>

          <h1 className="text-center font-display text-3xl tracking-[-0.02em] text-[#1A2E22] sm:text-4xl">
            You&apos;re all set, {firstName}!
          </h1>
          <p className="mt-2 text-center text-[15px] leading-relaxed text-[#5C6D5F]">
            KinCare is ready. Everything about {elderName} care is now organized and secure.
          </p>

          <div className="mt-6 space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
              <span className="text-sm text-[#1A2E22]">Care profile created</span>
              {statusBadge(profileState)}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
              <span className="text-sm text-[#1A2E22]">Medication added</span>
              {statusBadge(medicationState)}
            </div>
            <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-4 py-3">
              <span className="text-sm text-[#1A2E22]">Circle member invited</span>
              {statusBadge(circleState)}
            </div>
          </div>

          <form action={completeOnboarding} className="mt-8">
            <button
              type="submit"
              className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
            >
              Go to my dashboard →
            </button>
          </form>
        </section>
      </div>
    </main>
  )
}
