import { redirect } from 'next/navigation'
import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { HealthInfoStepForm } from '@/components/onboarding/health-info-step-form'
import { createClient } from '@/lib/supabase/server'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function OnboardingHealthInfoPage({ searchParams }: Props) {
  const params = await searchParams
  const profileId = readParam(params.profileId)?.trim() ?? ''
  const profileState = readParam(params.profile)?.trim() || (profileId ? 'created' : 'skipped')

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: pref } = await supabase
    .from('user_preferences')
    .select('mode')
    .eq('user_id', user.id)
    .single()
  const mode: 'self' | 'caregiver' = pref?.mode === 'self' ? 'self' : 'caregiver'

  let firstName = 'your loved one'
  if (profileId) {
    const { data: profile } = await supabase
      .from('care_profiles')
      .select('full_name, owner_id')
      .eq('id', profileId)
      .single()
    if (profile?.owner_id === user.id) {
      const full = ((profile.full_name as string) ?? '').trim()
      firstName = full.split(/\s+/)[0] || firstName
    }
  }

  const medicationHref = `/onboarding/medication${
    profileId
      ? `?profileId=${encodeURIComponent(profileId)}&profile=${encodeURIComponent(profileState)}`
      : `?profile=${encodeURIComponent(profileState)}`
  }`

  const title =
    mode === 'self'
      ? 'Tell us about your health'
      : `Tell us about ${firstName}'s health`

  const dobLabel = mode === 'self' ? 'Your date of birth' : 'Their date of birth'

  if (!profileId) {
    return (
      <OnboardingLayout
        step={3}
        title={title}
        description="Just two things — these help us prepare your emergency card."
        primaryLabel="Continue →"
        primaryHref={medicationHref}
        backHref="/onboarding/profile"
        skipHref={medicationHref}
        skipLabel="Skip for now"
      >
        <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4 text-sm text-[#5C6D5F]">
          <p className="font-medium text-[#1A2E22]">Profile is required to save health info.</p>
          <p className="mt-1">You can continue and add this from profile settings later.</p>
        </div>
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout
      step={3}
      title={title}
      description="Just two things — these help us prepare your emergency card."
      primaryLabel="Continue"
      primaryFormId="onboarding-health-info-form"
      backHref="/onboarding/profile"
      skipHref={medicationHref}
      skipLabel="Skip for now"
    >
      <HealthInfoStepForm profileId={profileId} nextHref={medicationHref} dobLabel={dobLabel} />
    </OnboardingLayout>
  )
}
