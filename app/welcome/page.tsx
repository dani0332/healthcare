import Link from 'next/link'

export default function WelcomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#1A2E22] px-6 py-12">
      <div className="w-full max-w-lg text-center">
        {/* Brand */}
        <p className="text-sm font-medium tracking-widest text-[#7BAE8A] uppercase">
          KinCare
        </p>

        {/* Headline */}
        <h1 className="mt-6 font-display text-4xl leading-tight text-white sm:text-5xl">
          Nothing falls
          <br />
          through the cracks.
        </h1>

        {/* Supporting copy */}
        <p className="mt-6 text-lg leading-relaxed text-white/70">
          Caring for someone you love is the hardest job there is. KinCare makes sure the
          medications, appointments, and emergency information are always where you need
          them.
        </p>

        {/* Primary CTA */}
        <div className="mt-10">
          <Link
            href="/signup"
            className="inline-block rounded-full bg-[#7BAE8A] px-8 py-4 text-base font-semibold text-white transition-colors hover:bg-[#4A7A5C]"
          >
            Begin →
          </Link>
        </div>

        {/* Secondary — already have account */}
        <p className="mt-6 text-sm text-white/50">
          Already have an account?{' '}
          <Link
            href="/login"
            className="text-white/70 underline underline-offset-2 transition-colors hover:text-white"
          >
            Sign in
          </Link>
        </p>

        {/* Trust signal */}
        <div className="mt-16 flex items-center justify-center gap-6 text-xs text-white/40">
          <span>No credit card required</span>
          <span>·</span>
          <span>Healthcare-grade security</span>
          <span>·</span>
          <span>Free to get started</span>
        </div>
      </div>
    </main>
  )
}
