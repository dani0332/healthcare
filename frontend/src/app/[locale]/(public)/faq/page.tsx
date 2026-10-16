import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { LandingFooter } from '@/components/landing/landing-footer';
import { LandingNav } from '@/components/landing/landing-nav';
import type { ReactNode } from 'react';

export const metadata: Metadata = {
  title: 'FAQ - Welluna',
  description: 'Answers to common questions about Welluna care coordination, privacy, and support.',
};

type Faq = { question: string; answer: ReactNode };

const faqs: Faq[] = [
  {
    question: 'What is Welluna?',
    answer: <p>Welluna is a family care coordination and health management platform built for every phase of care — from tracking a parent&apos;s vitals to managing a child&apos;s medications to keeping the whole family&apos;s care information in one place. Instead of juggling notebooks, group texts, and scattered apps, Welluna gives your family (or care circle) a single, secure home for health tracking, medication management, appointments, and communication.</p>,
  },
  {
    question: 'Who is Welluna for?',
    answer: <p>Welluna is built for anyone coordinating care for another person — parents managing a child&apos;s health, adult children caring for aging parents, spouses supporting a partner through a health condition, or professional and family caregivers who need to stay in sync. It works equally well for a single profile or for a household managing care for multiple family members at once.</p>,
  },
  {
    question: 'What makes Welluna different from other health apps?',
    answer: <p>Most health apps are built for one person tracking their own data. Welluna is built around the care circle — the group of people (family, caregivers, sometimes providers) who need visibility into one person&apos;s care. Multi-profile management, shared communication, and role-appropriate access are core to how the platform works, not an add-on.</p>,
  },
  {
    question: 'What can I track in Welluna?',
    answer: (
      <ul className="list-disc space-y-2 pl-5">
        <li>Health vitals — blood pressure, blood sugar, weight, and other key metrics, classified against recognized clinical guidelines (AHA/ADA) so you can see at a glance what&apos;s in range.</li>
        <li>Medications — dosages, schedules, and refill tracking, with an automatic drug interaction checker.</li>
        <li>Preventive care — personalized screening and checkup reminders based on established guidelines (USPSTF, CDC, ACS, AAO).</li>
        <li>Appointments — a shared calendar across every profile in your care circle.</li>
        <li>Symptoms — log and track symptoms over time to spot patterns and share them with a provider.</li>
        <li>Bills — keep care-related bills and expenses in one place instead of buried in email.</li>
        <li>To-dos — a shared task list so care responsibilities don&apos;t fall through the cracks.</li>
        <li>Contacts — doctors, specialists, pharmacies, and other key contacts for each profile, all in one place.</li>
        <li>Care Circle updates — a communication feed so everyone involved in someone&apos;s care stays informed without a group text spiraling out of control.</li>
        <li>And much more — Welluna keeps growing to cover the everyday details of coordinating care.</li>
      </ul>
    ),
  },
  {
    question: 'How does the medication interaction checker work?',
    answer: <p>Welluna checks medications against the FDA&apos;s own drug data (via the OpenFDA API) to flag potential interactions. This lookup happens securely on our servers — your medication list is never sent to a third party for this check.</p>,
  },
  {
    question: 'What is the QR emergency card?',
    answer: <p>Each profile can generate a QR code that, when scanned, surfaces critical health information — conditions, medications, allergies, emergency contacts — for use in urgent situations, such as by a first responder or school nurse.</p>,
  },
  {
    question: 'Can I manage care for more than one person?',
    answer: <p>Yes. Welluna supports multiple profiles under one account, so you can manage care for a child, a parent, and yourself from the same dashboard.</p>,
  },
  {
    question: "Can I generate a report to bring to a doctor's appointment?",
    answer: <p>Yes. Welluna can generate a printable health report summarizing vitals, medications, and history for a given profile — useful for appointments, school forms, or a new provider.</p>,
  },
  {
    question: 'What plans does Welluna offer?',
    answer: (
      <>
        <p>Welluna offers three plans, each designed for a different care situation:</p>
        <ul className="mt-3 list-disc space-y-2 pl-5">
          <li><strong>Solo — $7.99/month.</strong> Care coordination for one person, with 1 care profile and up to 5 Care Circle members.</li>
          <li><strong>Duo — $11.99/month.</strong> For two people, with 2 care profiles, up to 10 Care Circle members, and cross-profile care coordination.</li>
          <li><strong>Family — $19.99/month.</strong> For the whole household, with up to 6 care profiles, unlimited Care Circle members, and role-based access controls.</li>
        </ul>
        <p className="mt-3">Annual billing is also available. For a full side-by-side comparison of what&apos;s included in each plan, visit our <Link href="/pricing" className="font-semibold text-[#108135] underline underline-offset-2 hover:text-[#0D6D2D]">pricing page</Link>.</p>
      </>
    ),
  },
  {
    question: 'Is there a free trial?',
    answer: <p>Yes. Every plan starts with a 14-day free trial, so you can try Welluna with your own family&apos;s care information before you commit.</p>,
  },
  {
    question: 'Can I change plans or cancel?',
    answer: <p>Yes. Upgrades take effect immediately. If you downgrade or cancel, you keep access to your existing data.</p>,
  },
  {
    question: 'Is my health data private and secure?',
    answer: <p>Yes. Protecting sensitive family health information is central to how Welluna is built. We maintain a Privacy Policy, Terms of Service, and a HIPAA Notice of Privacy Practices, and sensitive lookups (like medication interaction checks) are handled server-side rather than passed to third parties.</p>,
  },
  {
    question: 'Is Welluna HIPAA-compliant?',
    answer: <p>Welluna is built with HIPAA-aligned practices in mind, and we&apos;re continuing to invest in our compliance infrastructure as the platform grows.</p>,
  },
  {
    question: "Who can see my family's information?",
    answer: <p>Only the people you invite into your care circle. You control who has access to each profile, so a grandparent, co-parent, or professional caregiver only sees what you choose to share.</p>,
  },
  {
    question: 'How do I get started with Welluna?',
    answer: <p>Choose the plan that fits your family and start your 14-day free trial. Then set up a profile for yourself or the person you&apos;re caring for, and start adding vitals, medications, and appointments. You can invite other members of your Care Circle at any point.</p>,
  },
  {
    question: 'Can I invite other family members or caregivers?',
    answer: <p>Yes — you can invite others into a care circle so they can view or contribute to a profile&apos;s care information, depending on the access you grant them.</p>,
  },
  {
    question: 'What devices does Welluna work on?',
    answer: <p>Welluna works in any modern web browser on your phone, tablet, or computer, so you can access your care information wherever you are. You can also add Welluna to your phone&apos;s home screen for one-tap access that feels like a native app.</p>,
  },
  {
    question: 'Where is Welluna available?',
    answer: <p>Welluna is currently available in the United States. We&apos;re working toward a global launch and plan to expand to more countries in the near future.</p>,
  },
  {
    question: 'Is there a Welluna iOS or Android app?',
    answer: <p>Our dedicated iOS and Android apps are coming soon and are currently in development. In the meantime, you can add Welluna to your home screen on iPhone or Android. It opens with one tap, just like an app, using the same account and the same data.</p>,
  },
  {
    question: 'How do I add Welluna to my home screen?',
    answer: (
      <>
        <p>It takes less than a minute. Open Welluna in your phone&apos;s browser, then follow the steps for your device.</p>
        <p className="mt-4 font-semibold text-[#1E2E28]">iPhone (Safari)</p>
        <ol className="mt-2 list-decimal space-y-2 pl-5">
          <li>Tap the Share button at the bottom of the screen.</li>
          <li>Scroll down and tap Add to Home Screen.</li>
          <li>Tap Add in the top-right corner to confirm.</li>
        </ol>
        <p className="mt-3"><strong>Tip:</strong> Open Welluna from your new home screen icon. If you see an Open as Web App option, turn it on. It removes the browser toolbar, so Welluna fills the whole screen like a native app.</p>
        <p className="mt-4 font-semibold text-[#1E2E28]">Android (Chrome and other browsers)</p>
        <ol className="mt-2 list-decimal space-y-2 pl-5">
          <li>Tap the menu icon (three dots or lines) in your browser.</li>
          <li>Tap Add to Home Screen or Install App. The wording depends on your browser.</li>
          <li>Tap Add or Install to finish.</li>
        </ol>
        <p className="mt-3"><strong>Tip:</strong> Once installed, Welluna opens in its own window without browser toolbars, just like a native app.</p>
        <p className="mt-3">Either way, you&apos;ll sign in with the same account, so your care information is always up to date on every device.</p>
      </>
    ),
  },
  {
    question: 'Will I need a new account when the native app launches?',
    answer: <p>No. When the apps are available, you&apos;ll simply sign in with your existing Welluna account, and everything you&apos;ve added will be there waiting for you.</p>,
  },
  {
    question: 'How will I know when the native app is available?',
    answer: <p>We&apos;ll announce it by email and on our website as soon as the iOS and Android apps are ready to download.</p>,
  },
  {
    question: "What if I have a question that's not answered here?",
    answer: <p>Email our support team at <a href="mailto:support@getwelluna.com" className="font-semibold text-[#108135] underline underline-offset-2 hover:text-[#0D6D2D]">support@getwelluna.com</a> and we&apos;ll get back to you as soon as possible.</p>,
  },
  {
    question: 'Can I delete my account and all my data?',
    answer: <p>Yes. After you sign in, go to Settings, scroll to the bottom, and select Delete my account. Please note that you&apos;ll have a 30-day grace period to cancel the deletion before your data is permanently removed.</p>,
  },
];

export default function FaqPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]">
      <LandingNav />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-5 sm:py-16 lg:px-6 lg:py-20">
          <section className="max-w-3xl">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Help center</p>
            <h1 className="mt-3 text-[38px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[52px]">
              Welluna FAQ
            </h1>
            <p className="mt-5 text-[17px] leading-[1.7] text-[#5C6D5F] sm:text-[18px]">
              Learn how Welluna helps you keep care information organized, secure, and easier to share with the people who matter.
            </p>
          </section>

          <section className="mt-12 w-full">
            <div className="space-y-3">
              {faqs.map((faq, index) => (
                <details key={faq.question} open={index === 0} className="group rounded-xl border border-[#DCE8E0] bg-white transition-shadow open:shadow-[0_8px_22px_rgba(26,46,34,0.05)]">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-5 px-5 py-5 text-base font-semibold text-[#1E2E28] marker:hidden sm:px-6">
                    <span>{faq.question}</span>
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#EAF5ED] text-lg font-normal leading-none text-[#108135] transition-transform group-open:rotate-45" aria-hidden>
                      +
                    </span>
                  </summary>
                  <div className="border-t border-[#E8F0EA] px-5 pb-5 pt-4 text-sm leading-7 text-[#5C6D5F] sm:px-6">
                    {faq.answer}
                  </div>
                </details>
              ))}
            </div>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
