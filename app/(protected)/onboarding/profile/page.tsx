import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { OnboardingProfileStepForm } from '@/components/onboarding/profile-step-form'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'

export default async function OnboardingProfilePage() {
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

  const meta = (user.user_metadata as Record<string, unknown> | undefined) ?? undefined
  const fullName =
    typeof meta?.full_name === 'string'
      ? meta.full_name
      : typeof meta?.name === 'string'
        ? meta.name
        : ''
  const nameParts = fullName.trim().split(/\s+/).filter(Boolean)
  const initialFirstName = mode === 'self' ? (nameParts[0] ?? '') : ''
  const initialLastName = mode === 'self' ? nameParts.slice(1).join(' ') : ''

  return (
    <OnboardingLayout
      step={2}
      title={mode === 'self' ? "Let's set up your health profile" : "Tell us about the person you're caring for"}
      description="You can always add more profiles later."
      primaryLabel="Save & Continue →"
      primaryFormId="onboarding-profile-form"
      backHref="/onboarding/preview"
      skipHref="/onboarding/health-info?profile=skipped"
      skipLabel="Skip for now"
    >
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 2 of 5</p>
      <OnboardingProfileStepForm
        mode={mode}
        initialFirstName={initialFirstName}
        initialLastName={initialLastName}
      />
    </OnboardingLayout>
  )
}
