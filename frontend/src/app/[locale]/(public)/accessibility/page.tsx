import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { LandingNav } from '@/components/landing/landing-nav';
import { ManagedContent } from '@/components/shared/managed-content';

export const metadata: Metadata = {
  title: 'Accessibility Statement',
  description: 'Welluna accessibility statement and WCAG 2.2 AA commitment.',
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const headingId = slugify(title);

  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-[#DDE7E1] bg-white p-6 sm:p-8">
      <h2 id={headingId} className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">
        {title}
      </h2>
      <div className="mt-4 space-y-3 text-base leading-7 text-[#5C6D5F]">{children}</div>
    </section>
  );
}

const accessibilityFeatures = [
  {
    title: 'Keyboard Navigation',
    description: 'Core app flows are designed for keyboard operation, logical tab order, and visible focus states.',
  },
  {
    title: 'Screen Reader Compatibility',
    description: 'We use semantic structure, landmarks, labels, and assistive announcements across critical workflows.',
  },
  {
    title: 'Text Alternatives',
    description: 'Meaningful visuals include descriptive text alternatives while decorative imagery is hidden from assistive technology.',
  },
  {
    title: 'Color Contrast',
    description: 'Our palette targets WCAG contrast guidance for body text, large text, controls, and key UI states.',
  },
  {
    title: 'Responsive Accessibility',
    description: 'Layouts adapt across devices with touch-friendly controls, readable spacing, and scalable content.',
  },
  {
    title: 'Forms & Error Handling',
    description: 'Forms include labels, helpful instructions, and error messages designed to work with assistive tools.',
  },
  {
    title: 'Focus Management',
    description: 'Dialogs and dynamic interfaces are built to keep focus predictable and prevent users from losing context.',
  },
  {
    title: 'Readable Typography',
    description: 'We use clear hierarchy, line length, and spacing choices to support caregivers and older adults.',
  },
];

export default async function AccessibilityPage() {
  return (
    <div className="min-h-screen bg-[#F5F8F6] text-[#1A2E22]">
      <LandingNav />

      <main className="px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-5xl space-y-8">
          <section className="rounded-2xl border border-[#DDE7E1] bg-white p-6 sm:p-8">
            <span className="inline-flex rounded-full bg-[#EBF4EE] px-3 py-1 text-sm font-semibold uppercase tracking-[0.14em] text-[#315C42]">
              Accessibility
            </span>
            <h1 className="mt-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium text-[#1A2E22]">
              Accessibility Statement
            </h1>
            <p className="mt-3 max-w-3xl text-lg leading-8 text-[#5C6D5F]">
              Accessibility is core to the Welluna mission. We build for families coordinating care under pressure, and that means making the product usable for everyone.
            </p>
            <p className="mt-3 text-base text-[#5C6D5F]">Last updated: July 4, 2026</p>
          </section>

          <ManagedContent
            slug="legal.accessibility"
            fallback={
              <>
          <Section title="Our Commitment to Accessibility">
            <p>
              Welluna is committed to providing an experience that works for all users, including people with disabilities, older adults, and caregivers supporting loved ones.
            </p>
            <p>
              We treat accessibility as a core quality requirement across design, engineering, and content so essential caregiving tasks remain clear and actionable.
            </p>
          </Section>

          <Section title="Standards & Compliance">
            <p>We strive to meet the Web Content Accessibility Guidelines (WCAG) 2.2 Level AA across our application and public pages.</p>
            <p>Our accessibility approach also aligns with ADA-informed principles of equal access, reasonable usability, and continuous improvement.</p>
          </Section>

          <Section title="Accessibility Features">
            <div className="grid gap-4 sm:grid-cols-2">
              {accessibilityFeatures.map((feature) => (
                <article key={feature.title} className="rounded-2xl border border-[#DDE7E1] bg-white p-4">
                  <p className="font-semibold text-[#1A2E22]">{feature.title}</p>
                  <p className="mt-1 text-base leading-7 text-[#5C6D5F]">{feature.description}</p>
                </article>
              ))}
            </div>
          </Section>

          <Section title="Designed With Caregivers in Mind">
            <ul className="space-y-3">
              {[
                'Simplified navigation patterns reduce time-to-task in urgent care moments.',
                'Plain-language microcopy avoids jargon and supports clearer decisions.',
                'High-stakes experiences like LunaTag™ and health reports prioritize clarity and scannability.',
                'Consistent layouts and interaction patterns help reduce cognitive load over repeated daily use.',
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-0.5 text-[#315C42]">
                    ✓
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Ongoing Efforts">
            <p>Accessibility work is continuous. We regularly evaluate interfaces, prioritize issues by user impact, and ship iterative improvements.</p>
            <ul className="list-inside list-disc space-y-2">
              <li>Automated accessibility testing for critical workflows and regressions.</li>
              <li>Structured audits of medication tracker, health vitals, and care circle screens.</li>
              <li>Improved focus handling for modals and other dynamic content.</li>
              <li>Broader assistive technology support across desktop and mobile contexts.</li>
            </ul>
          </Section>

          <Section title="Feedback & Reporting Issues">
            <p>If you encounter an accessibility barrier, we want to hear from you. Your feedback helps us improve Welluna for all caregiving families.</p>
            <div className="rounded-xl border border-[#3B6B4E]/40 bg-[#EBF4EE] p-5">
              <p className="font-semibold text-[#315C42]">
                Contact:{' '}
                <a className="underline-offset-2 hover:underline" href="mailto:contact@getwelluna.com">
                  contact@getwelluna.com
                </a>
              </p>
              <p className="mt-1 text-base text-[#315C42]">Subject line: Accessibility Feedback</p>
              <ul className="mt-3 list-inside list-disc space-y-1 text-base text-[#315C42]">
                <li>The page or feature where the issue occurred.</li>
                <li>What assistive technology or device you were using.</li>
                <li>What happened and what outcome you expected.</li>
              </ul>
            </div>
          </Section>

          <section className="rounded-2xl border border-[#DDE7E1] bg-white p-6 sm:p-8">
            <p className="text-base leading-7 text-[#5C6D5F]">
              Accessibility matters because caregiving is human work that often happens under stress. Welluna is built so every family can act with confidence, regardless of ability or device.
            </p>
          </section>
              </>
            }
          />
        </div>
      </main>

      <footer className="border-t border-[#DDE7E1] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-base text-[#5C6D5F]">© {new Date().getFullYear()} Welluna. All rights reserved.</p>
          <nav aria-label="Legal links" className="flex flex-wrap gap-x-4 gap-y-2 text-base">
            {[
              { label: 'Privacy', href: '/privacy' },
              { label: 'Terms', href: '/terms' },
            ].map((link) => (
              <Link key={link.href} href={link.href} className="text-[#315C42] underline-offset-2 hover:underline">
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
