import { TermsScrollReporter } from '@/components/legal/terms-scroll-reporter';
import { TERMS_EFFECTIVE_DATE, TERMS_LAST_UPDATED, TERMS_TEXT } from '@/lib/legal/terms';

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
      <TermsScrollReporter />
      <div className="mx-auto max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#3B6B4E]">
          Welluna
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-[#5C6D5F]">
          Effective Date: {TERMS_EFFECTIVE_DATE}
          <br />
          Last Updated: {TERMS_LAST_UPDATED}
        </p>

        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Terms of Service
            </h2>
            <pre className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#5C6D5F]">
              {TERMS_TEXT}
            </pre>
          </div>
        </div>
      </div>
    </main>
  );
}
