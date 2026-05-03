import { hasAcceptedCurrentTerms } from '@/app/actions/terms'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { TermsAcceptanceGate } from '@/components/onboarding/terms-acceptance-gate'

export default async function TermsAcceptPage() {
  // If already accepted, redirect to dashboard
  const alreadyAccepted = await hasAcceptedCurrentTerms()
  if (alreadyAccepted) redirect('/dashboard')

  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const onboardingCompleted = user?.user_metadata?.onboarding_completed ?? false
  const termsDestination = onboardingCompleted ? '/dashboard' : '/onboarding/concern'

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F3EEE8] px-4 py-12">
      <div className="w-full max-w-md">
        
        {/* Logo / Brand */}
        <div className="mb-8 text-center">
          <h1 className="font-display text-3xl text-[#1A2E22]">
            KinCare
          </h1>
        </div>

        {/* Card */}
        <div className="rounded-2xl border border-[#E8E0D8] bg-white p-8 shadow-sm">
          
          <h2 className="font-display text-xl text-[#1A2E22]">
            Updated Terms of Service
          </h2>
          
          <p className="mt-2 text-sm text-[#5C6D5F]">
            We have updated our Terms of Service. Please review and accept the updated terms to continue using KinCare.
          </p>

          <div className="mt-4 rounded-xl bg-[#F3EEE8] px-4 py-3">
            <p className="text-xs text-[#5C6D5F]">
              Effective date: May 1, 2025 · Last updated: April 30, 2026
            </p>
          </div>

          <p className="mt-4 text-sm text-[#5C6D5F]">
            You can read the full{' '}
            <a
              href="/terms"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#7BAE8A] underline underline-offset-2 hover:text-[#4A7A5C]"
            >
              Terms of Service
            </a>
            {' '}before agreeing.
          </p>

          <TermsAcceptanceGate destination={termsDestination} />
        </div>

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-[#5C6D5F]">
          © 2026 KinCare, Inc. All rights reserved.
        </p>

      </div>
    </main>
  )
}
