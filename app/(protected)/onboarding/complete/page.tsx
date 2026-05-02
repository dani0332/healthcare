import { redirect } from 'next/navigation'
import { completeOnboarding } from '@/app/actions/auth'
import { createClient } from '@/lib/supabase/server'
import { acceptTerms, hasAcceptedCurrentTerms } from '@/app/actions/terms'
import { CURRENT_TERMS_VERSION } from '@/lib/terms-version'
import { TermsAcceptanceGate } from '@/components/onboarding/terms-acceptance-gate'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function statusBadge(done: boolean) {
  return done ? (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#EBF4EE] text-[#2d5c3d]">✓</span>
  ) : (
    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#eef0f2] text-[#8A9A8D]">-</span>
  )
}

export default async function OnboardingCompletePage({ searchParams }: Props) {
  void acceptTerms
  void CURRENT_TERMS_VERSION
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

  const { data: pref } = await supabase
    .from('user_preferences')
    .select('mode')
    .eq('user_id', user.id)
    .single()
  const mode: 'self' | 'caregiver' = pref?.mode === 'self' ? 'self' : 'caregiver'

  let profileFirstName = 'your loved one'
  {
    let profileFullName: string | null = null
    if (profileId) {
      const { data: profileById } = await supabase
        .from('care_profiles')
        .select('full_name, owner_id')
        .eq('id', profileId)
        .single()
      if (profileById?.owner_id === user.id) {
        profileFullName = ((profileById.full_name as string | null) ?? '').trim() || null
      }
    }
    if (!profileFullName) {
      const { data: latestProfile } = await supabase
        .from('care_profiles')
        .select('full_name')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()
      profileFullName = ((latestProfile?.full_name as string | null) ?? '').trim() || null
    }
    if (profileFullName) {
      profileFirstName = profileFullName.split(/\s+/)[0] || profileFirstName
    }
  }

  const subheading =
    mode === 'self'
      ? 'KinCare is ready. Everything for your health profile is set up and ready to go.'
      : `KinCare is ready. Everything for ${profileFirstName}'s care profile is set up and ready to go.`
  const alreadyAccepted = await hasAcceptedCurrentTerms()

  const { data: prefs } = await supabase
    .from('user_preferences')
    .select('primary_concern')
    .eq('user_id', user.id)
    .maybeSingle()

  const primaryConcern = prefs?.primary_concern ?? null

  const CONCERN_ROUTES: Record<string, string> = {
    medications: `/medications?profileId=${encodeURIComponent(profileId)}&onboarding=true`,
    appointments: `/appointments?profileId=${encodeURIComponent(profileId)}&onboarding=true`,
    emergency: `/qr-card?profileId=${encodeURIComponent(profileId)}&onboarding=true`,
    coordination: `/circle?profileId=${encodeURIComponent(profileId)}&onboarding=true`,
  }

  const destination =
    primaryConcern && profileId
      ? CONCERN_ROUTES[primaryConcern] ?? '/dashboard'
      : '/dashboard'

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[640px]">
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
          <div className="mx-auto mb-4 h-16 w-16 rounded-full bg-[#EBF4EE] p-1">
            <div className="onboarding-checkmark h-full w-full rounded-full border-2 border-[#7BAE8A]" />
          </div>

          <h1 className="text-center font-display text-3xl tracking-[-0.02em] text-[#1A2E22] sm:text-4xl">
            You&apos;re all set!
          </h1>
          <p className="mt-2 text-center text-[15px] leading-relaxed text-[#5C6D5F]">
            {subheading}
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

          {alreadyAccepted ? (
            <form action={completeOnboarding} className="mt-8">
              <input type="hidden" name="destination" value={destination} />
              <button
                type="submit"
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
              >
                {primaryConcern ? 'Go to your setup →' : 'Go to dashboard →'}
              </button>
            </form>
          ) : (
            <TermsAcceptanceGate destination={destination} />
          )}
        </section>
      </div>
    </main>
  )
}
