import Link from 'next/link'

type Props = {
  step: 1 | 2 | 3 | 4 | 5
  /** Progress segments and “Step X of Y”. Defaults to 5 for legacy screens (e.g. circle). */
  totalSteps?: 4 | 5
  title: string
  description: string
  children: React.ReactNode
  primaryLabel: string
  backHref?: string
  skipHref?: string
  skipLabel?: string
  hideProgress?: boolean
  primaryFormId?: string
  primaryHref?: string
}

export function OnboardingLayout({
  step,
  totalSteps = 5,
  title,
  description,
  children,
  primaryLabel,
  backHref,
  skipHref,
  skipLabel = 'Skip this step',
  hideProgress = false,
  primaryFormId,
  primaryHref,
}: Props) {
  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[600px]">
        <div className="mb-5 text-center font-display text-3xl tracking-[-0.02em]">
          <span className="font-semibold text-[#7BAE8A]">Kin</span>
          <span className="font-normal text-[#1A2E22]">Care</span>
        </div>

        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
          {!hideProgress ? (
            <div className="mb-6">
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))`,
                }}
              >
                {Array.from({ length: totalSteps }, (_, i) => i + 1).map((segment) => (
                  <span
                    key={segment}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      segment <= step ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
                    }`}
                    aria-hidden
                  />
                ))}
              </div>
              <p className="mt-2 text-center text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">
                {step === totalSteps
                  ? 'Almost done — one last thing'
                  : step === 1
                    ? 'Just getting started'
                    : `${totalSteps - step} step${totalSteps - step === 1 ? '' : 's'} to go`}
              </p>
            </div>
          ) : null}

          <header>
            <h1 className="font-display text-3xl tracking-[-0.02em] text-[#1A2E22] sm:text-4xl">{title}</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5C6D5F]">{description}</p>
          </header>

          <div className="mt-6">{children}</div>

          <div className="mt-8 space-y-3 border-t border-[#E8E0D8] pt-6">
            {primaryHref ? (
              <Link
                href={primaryHref}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
              >
                {primaryLabel}
              </Link>
            ) : (
              <button
                type="submit"
                form={primaryFormId}
                className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
              >
                {primaryLabel}
              </button>
            )}

            {skipHref ? (
              <Link
                href={skipHref}
                className="block text-center text-sm text-[#8A9A8D] transition-colors duration-200 hover:text-[#5C6D5F]"
              >
                {skipLabel}
              </Link>
            ) : null}

            {backHref ? (
              <Link
                href={backHref}
                className="block text-center text-sm font-medium text-[#45785A] transition-colors duration-200 hover:text-[#1A2E22]"
              >
                Back
              </Link>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  )
}
