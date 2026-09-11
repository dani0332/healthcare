'use client';
import type { ReactNode } from 'react';
import { BrandLogo } from '@/components/layout/brand-logo';

type OnboardingCardProps = {
  step?: number;
  totalSteps?: number;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  hideProgress?: boolean;
  referenceStepper?: boolean;
};

export function OnboardingCard({
  step = 1,
  totalSteps = 7,
  title,
  description,
  children,
  footer,
  hideProgress = false,
  referenceStepper = false,
}: OnboardingCardProps) {
  return (
    <main className="h-screen overflow-y-auto [scrollbar-gutter:stable] bg-[#fbfbfa] px-4 py-8 sm:py-12">
      <div className={`mx-auto w-full ${referenceStepper ? 'max-w-[1360px]' : 'max-w-[640px]'}`}>
        <div className="mb-14 flex justify-start pl-0 sm:pl-2">
          <BrandLogo ariaLabel="Welluna home" priority imageClassName="w-[176px]" />
        </div>

        <section className={`rounded-[1.7rem] border border-[#f0f1ef] bg-white shadow-[0_18px_40px_rgba(26,46,34,0.04)] ${referenceStepper ? 'grid gap-8 p-8 lg:grid-cols-[360px_minmax(0,1fr)] lg:gap-16 lg:p-20' : 'p-6 sm:p-8'}`}>
          {referenceStepper ? (
            <aside className="hidden lg:block" aria-label="Onboarding progress">
              <div className="relative space-y-9">
                <div
                  className="absolute left-[25px] top-12 h-[calc(100%-48px)] w-px"
                  style={{
                    background: `linear-gradient(to bottom, #108135 0%, #108135 ${((Math.max(step - 1, 0)) / Math.max(totalSteps - 1, 1)) * 100}%, #dfe8e2 ${((Math.max(step - 1, 0)) / Math.max(totalSteps - 1, 1)) * 100}%, #dfe8e2 100%)`,
                  }}
                  aria-hidden
                />
                <div
                  className="pointer-events-none absolute -right-8 top-0 grid gap-9"
                  style={{ gridTemplateRows: `repeat(${totalSteps}, 52px)` }}
                  aria-hidden
                >
                  <div className="absolute left-1/2 top-[26px] bottom-[26px] -translate-x-1/2 border-l border-dashed border-[#dfe8e2]">
                    <div
                      className="absolute left-[-1px] top-0 border-l border-dashed border-[#108135]"
                      style={{ height: `${((Math.max(step - 1, 0)) / Math.max(totalSteps - 1, 1)) * 100}%` }}
                    />
                  </div>
                  {Array.from({ length: totalSteps }, (_, index) => index + 1).map((segment) => (
                    <span
                      key={segment}
                      className={`relative z-10 h-3 w-3 self-center justify-self-center rounded-full border-2 ${
                        segment < step
                          ? 'border-[#108135] bg-[#108135]'
                          : segment === step
                            ? 'border-[#108135] bg-white'
                            : 'border-[#dfe8e2] bg-white'
                      }`}
                    />
                  ))}
                </div>
                {Array.from({ length: totalSteps }, (_, index) => index + 1).map((segment) => (
                  <div key={segment} className="relative flex items-center gap-6">
                    <span className={`relative z-10 flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-[10px] border text-[18px] ${segment <= step ? 'border-[#108135] bg-[#108135] text-white' : 'border-[#e1e5e2] bg-[#f8f9f8] text-[#68716c]'}`}>
                      {String(segment).padStart(2, '0')}
                    </span>
                    <span className={`text-[18px] ${segment < step ? 'font-semibold text-[#108135]' : segment === step ? 'text-[#1d2b22]' : 'text-[#68716c]'}`}>
                      Step {String(segment).padStart(2, '0')} of {String(totalSteps).padStart(2, '0')}
                    </span>
                  </div>
                ))}
              </div>
            </aside>
          ) : null}

          {referenceStepper ? (
            <div className="mb-6 lg:hidden" aria-label={`Step ${step} of ${totalSteps}`}>
              <div className="flex gap-1.5">
                {Array.from({ length: totalSteps }, (_, index) => index + 1).map((segment) => (
                  <span key={segment} className={`h-1.5 flex-1 rounded-full ${segment <= step ? 'bg-[#108135]' : 'bg-[#e1e5e2]'}`} aria-hidden />
                ))}
              </div>
              <p className="mt-2 text-xs font-semibold text-[#108135]">Step {String(step).padStart(2, '0')} of {String(totalSteps).padStart(2, '0')}</p>
            </div>
          ) : null}

          {!hideProgress && !referenceStepper ? (
            <div className="mb-6">
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}>
                {Array.from({ length: totalSteps }, (_, index) => index + 1).map((segment) => (
                  <span
                    key={segment}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      segment <= step ? 'bg-[#3B6B4E]' : 'bg-[#E8E0D8]'
                    }`}
                    aria-hidden
                  />
                ))}
              </div>
              <p className="mt-2 text-center text-[11px] font-semibold uppercase tracking-[0.18em] text-[#8A9A8D]">
                Step {step} of {totalSteps}
              </p>
            </div>
          ) : null}

          <div className={referenceStepper ? 'lg:pt-1' : undefined}>
          <header>
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.03em] text-[#1A2E22] sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5C6D5F]">{description}</p>
          </header>

          <div className="mt-6">{children}</div>

          {footer ? <div className={`mt-8 ${referenceStepper ? 'pt-0' : 'border-t border-[#E8E0D8] pt-6'}`}>{footer}</div> : null}
          </div>
        </section>
      </div>
    </main>
  );
}
