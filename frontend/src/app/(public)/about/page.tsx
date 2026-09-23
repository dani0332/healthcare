import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { ManagedContent } from '@/components/shared/managed-content';

export const metadata: Metadata = {
  title: 'About Welluna',
  description: 'Why Welluna exists.',
};

export default async function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <LandingNav />
      <main className="flex-1">
        <section className="bg-white px-4 pb-4 pt-12 sm:px-5 sm:pb-6 sm:pt-16 lg:px-6">
          <div className="mx-auto w-full max-w-[1280px]">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Our story</p>
            <h1 className="mt-3 max-w-3xl text-[36px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[48px]">About Welluna</h1>
            <p className="mt-6 max-w-2xl text-[18px] leading-[1.55] text-[#5C6D5F] sm:text-[20px]">Care coordination should feel clear, calm, and shared—not like another full-time job.</p>
          </div>
        </section>
        <section className="bg-white px-4 pb-12 pt-0 sm:px-5 sm:pb-16 lg:px-6">
        <article className="mx-auto w-full max-w-[1280px]">
          <ManagedContent
            slug="marketing.about"
            fallback={
              <>
          <div className="mt-8 space-y-8 text-[16px] leading-[1.75] text-[#5C6D5F]">
            <section className="space-y-4">
              <h2 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.6px] text-[#1E2E28]">We built this because we needed it—and it didn&apos;t exist.</h2>
              <p>
                Before Welluna was an app, it was a spreadsheet, a shoebox of pharmacy printouts, and a phone that never
                seemed to stop buzzing at the worst possible hour.
              </p>
              <p>
                For years, our founder helped care for both parents through early-onset dementia - a diagnosis that
                doesn't wait for anyone to be ready. Medications changed. Doctors changed. Appointments piled up faster
                than anyone could track them by memory alone. And the work of caring for two parents didn't fall on one
                person - it fell across a family, scattered over different states and different time zones, trying to make
                decisions together over group texts sent at 11pm and calls picked up between meetings.
              </p>
              <p>
                Everyone was doing their best. Nobody had the full picture. Something as simple as "did Dad take his
                afternoon medication" could turn into three phone calls and a guess.
              </p>
              <p>
                There were nights when the hardest part wasn't the caregiving itself - it was the quiet after. Sitting
                with the question of <em>how did I get here, and what am I supposed to do now</em> - with no manual, no
                single place to turn, and no one else who could just take it off your plate.
              </p>
              <p>
                Welluna started as an attempt to solve that for one family. It's built from that experience - not from a
                boardroom, and not from a checklist of what a caregiving app is "supposed" to have, but from actually
                living the problem: the medication timelines, the appointment chaos, the sibling coordination, the
                exhaustion of being the one who remembers everything.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-[28px] font-semibold leading-[1.2] tracking-[-0.6px] text-[#1E2E28]">We&apos;re still building it—with you.</h2>
              <p>
                Welluna isn't finished, and we don't think it ever really will be. Caregiving looks different for every
                family, and the tool that helps should keep learning from the people using it. Every feature we've shipped
                so far has come from someone telling us what they actually needed - and that's how we intend to keep
                building: guided by the caregivers, families, and communities who trust us with something this personal.
              </p>
              <p>
                If you're in it right now - the coordinating, the remembering, the quiet 2am moments - we built this for
                you. And we'd love to hear what would make it better.
              </p>
            </section>
          </div>
              </>
            }
          />
        </article>
        </section>
      </main>
      <LandingFooter />
    </div>
  );
}
