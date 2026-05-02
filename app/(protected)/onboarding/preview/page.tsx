import Link from 'next/link'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

export default async function OnboardingPreviewPage() {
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
  const name = mode === 'self' ? 'You' : 'Eleanor Patterson'

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-6 py-12">
      <div className="mx-auto w-full max-w-lg">
        <div className="mb-6 text-center font-display text-3xl tracking-[-0.02em]">
          <Link href="/" aria-label="KinCare home">
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-[#1A2E22]">Care</span>
          </Link>
        </div>

        <h1 className="text-center font-display text-2xl text-[#1A2E22]">
          {mode === 'self'
            ? 'Never lose track of the things that matter most'
            : 'Give your loved one the care they deserve — without dropping the ball'}
        </h1>
        <p className="mt-2 text-center text-sm text-[#5C6D5F]">
          {mode === 'self'
            ? "Everything in one place — medications, appointments, and emergency info — so you're always prepared."
            : 'Coordinate care across your whole family — no more missed doses, forgotten appointments, or frantic phone calls.'}
        </p>

        <section className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#7BAE8A] text-sm font-semibold text-white">
              EP
            </div>
            <div>
              <p className="text-sm font-semibold text-[#1A2E22]">{name}</p>
              <p className="text-xs text-[#5C6D5F]">Care Dashboard</p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-[#EBF4EE] px-3 py-1 text-xs text-[#4A7A5C]">💊 Medications</span>
            <span className="rounded-full bg-[#EBF4EE] px-3 py-1 text-xs text-[#4A7A5C]">📅 Appointments</span>
            <span className="rounded-full bg-[#EBF4EE] px-3 py-1 text-xs text-[#4A7A5C]">👥 Care Circle</span>
          </div>

          <div className="my-4 border-t border-[#E8E0D8]" />

          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] px-3 py-2">
              <p className="text-sm text-[#1A2E22]">💊 Metformin 500mg</p>
              <span className="rounded-full bg-[#EBF4EE] px-2.5 py-0.5 text-xs text-[#4A7A5C]">8:00 AM</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] px-3 py-2">
              <p className="text-sm text-[#1A2E22]">📅 Dr. Chen — Cardiology</p>
              <span className="rounded-full bg-[#F2A97E]/20 px-2.5 py-0.5 text-xs text-[#C47A3A]">Tomorrow</span>
            </div>
          </div>

          <p className="mt-4 text-center text-xs text-[#5C6D5F]">🔒 HIPAA Secure · All data encrypted</p>
        </section>

        <div className="mt-6 grid gap-3 text-sm text-[#1A2E22] sm:grid-cols-3">
          <p className="rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-center">✓ Never miss a medication or refill</p>
          <p className="rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-center">✓ Walk into every appointment prepared</p>
          <p className="rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-center">✓ First responders get the right info instantly</p>
        </div>

        <Link
          href="/onboarding/profile"
          className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
        >
          Build my care plan →
        </Link>

        <p className="mt-3 text-center text-xs text-[#5C6D5F]">Takes less than 5 minutes. No credit card required.</p>
      </div>
    </main>
  )
}
