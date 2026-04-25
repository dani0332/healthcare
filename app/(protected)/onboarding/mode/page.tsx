import Link from 'next/link'
import { OnboardingModeStepForm } from '@/components/onboarding/mode-step-form'

export default function OnboardingModePage() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-5 text-center font-display text-3xl tracking-[-0.02em]">
          <Link href="/" aria-label="KinCare home">
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-[#1A2E22]">Care</span>
          </Link>
        </div>

        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 1 of 5</p>
          <h1 className="font-display text-2xl text-[#1A2E22]">Who are you setting up KinCare for?</h1>
          <p className="mt-2 text-sm text-[#5C6D5F]">You can always add more profiles later.</p>
          <OnboardingModeStepForm />
        </section>
      </div>
    </main>
  )
}
