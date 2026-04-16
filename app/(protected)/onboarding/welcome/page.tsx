import { redirect } from 'next/navigation'
import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { createClient } from '@/lib/supabase/server'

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

export default async function OnboardingWelcomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const meta = (user.user_metadata as Record<string, unknown> | undefined) ?? undefined
  const firstName = firstNameFromUser(meta, user.email ?? null)

  return (
    <OnboardingLayout
      step={1}
      hideProgress
      title={`Welcome to KinCare, ${firstName}.`}
      description="You're about to set up a secure, organized home for your loved one's care."
      primaryLabel="Let's get started →"
      primaryHref="/onboarding/profile"
    >
      <div className="space-y-4">
        <article className="flex gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-[#4A7A5C]">+</span>
          <div>
            <h2 className="font-display text-lg text-[#1A2E22]">Care Profile</h2>
            <p className="text-sm text-[#5C6D5F]">Store medical history, conditions, and emergency contacts safely.</p>
          </div>
        </article>

        <article className="flex gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FDF0E8] text-[#8b4a24]">●</span>
          <div>
            <h2 className="font-display text-lg text-[#1A2E22]">Medications</h2>
            <p className="text-sm text-[#5C6D5F]">Track every prescription with reminders and refill alerts.</p>
          </div>
        </article>

        <article className="flex gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
          <span className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f0ecf8] text-[#7f6ca8]">◎</span>
          <div>
            <h2 className="font-display text-lg text-[#1A2E22]">Care Circle</h2>
            <p className="text-sm text-[#5C6D5F]">Keep your whole family informed and coordinated.</p>
          </div>
        </article>

        <div className="pt-1">
          <span className="inline-flex rounded-full bg-[#EBF4EE] px-3 py-1 text-xs font-semibold text-[#2d5c3d]">Takes about 5 minutes</span>
        </div>
      </div>
    </OnboardingLayout>
  )
}
