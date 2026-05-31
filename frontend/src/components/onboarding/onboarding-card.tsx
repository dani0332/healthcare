'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

type OnboardingCardProps = {
  step?: number;
  totalSteps?: number;
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
  hideProgress?: boolean;
};

export function OnboardingCard({
  step = 1,
  totalSteps = 6,
  title,
  description,
  children,
  footer,
  hideProgress = false,
}: OnboardingCardProps) {
  return (
    <main className="min-h-screen bg-[#f3eee8] px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-[640px]">
        <div className="mb-5 text-center font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em]">
          <Link href="/" aria-label="KinCare home">
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-[#1A2E22]">Care</span>
          </Link>
        </div>

        <section className="rounded-[1.7rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
          {!hideProgress ? (
            <div className="mb-6">
              <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${totalSteps}, minmax(0, 1fr))` }}>
                {Array.from({ length: totalSteps }, (_, index) => index + 1).map((segment) => (
                  <span
                    key={segment}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      segment <= step ? 'bg-[#7BAE8A]' : 'bg-[#E8E0D8]'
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

          <header>
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.03em] text-[#1A2E22] sm:text-4xl">
              {title}
            </h1>
            <p className="mt-2 text-[15px] leading-relaxed text-[#5C6D5F]">{description}</p>
          </header>

          <div className="mt-6">{children}</div>

          {footer ? <div className="mt-8 border-t border-[#E8E0D8] pt-6">{footer}</div> : null}
        </section>
      </div>
    </main>
  );
}
