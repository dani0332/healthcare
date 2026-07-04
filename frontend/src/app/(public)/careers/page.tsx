import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';

export const metadata: Metadata = {
  title: 'Careers at Welluna',
  description: 'Careers at Welluna.',
};

export default function CareersPage() {
  return (
    <div className="min-h-screen bg-[#F3EEE8]">
      <LandingNav />
      <main className="mx-auto max-w-3xl px-5 py-14 sm:px-6 lg:px-8">
        <section className="rounded-[1.5rem] border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4A7A5C]">Welluna</p>
          <h1 className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
            Careers at Welluna
          </h1>
          <h2 className="mt-8 text-xl font-bold text-[#1A2E22]">No open roles right now</h2>

          <div className="mt-5 space-y-5 text-base leading-7 text-[#3f5145]">
            <p>
              Thank you for your interest in joining Welluna. We're a small team building tools to help families take
              care of the people they love - and right now, that team is just getting started.
            </p>
            <p>
              We don't have any open positions at the moment, but we're always glad to hear from people who care about
              this mission. If you'd like to be considered for future opportunities, send your resume to{' '}
              <a href="mailto:careers@getwelluna.com" className="font-semibold text-[#45785A] underline underline-offset-4">
                careers@getwelluna.com
              </a>
              . Let us know what you're passionate about and where you think you'd fit.
            </p>
            <p>We'll keep your information on file and reach out if something opens up that feels like the right match.</p>
          </div>
        </section>
      </main>
    </div>
  );
}
