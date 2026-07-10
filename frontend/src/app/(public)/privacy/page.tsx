import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingNav } from '@/components/landing/landing-nav';

export const metadata: Metadata = {
  title: 'Privacy Policy - Welluna',
  description: 'How Welluna collects, uses, protects, and shares personal and care-related information.',
};

const sections = [
  {
    title: 'Information We Collect',
    body: [
      'We collect information you provide when creating an account, building care profiles, inviting care circle members, uploading documents, tracking medications, logging vitals, and using other Welluna features.',
      'This may include contact details, profile details, caregiving notes, health-related information you choose to enter, subscription information, and basic device or usage information needed to operate and protect the service.',
    ],
  },
  {
    title: 'How We Use Information',
    body: [
      'We use information to provide the Welluna platform, coordinate care workflows, send reminders and notifications, personalize your account, troubleshoot issues, prevent abuse, improve reliability, and support customer service.',
      'We do not sell personal health information. We use care-related information only to operate, secure, and improve the services requested by you and your authorized care circle.',
    ],
  },
  {
    title: 'Care Circle Sharing',
    body: [
      'Information may be visible to people you invite to a care circle according to the access role and visibility settings you choose. You are responsible for inviting only trusted people and reviewing their access over time.',
      'Emergency profile details may be shown through LunaTag™ when you enable those fields for first responders.',
    ],
  },
  {
    title: 'Security',
    body: [
      'We use administrative, technical, and organizational safeguards designed to protect account and care information. No internet service can guarantee absolute security, but we continue to improve safeguards as Welluna grows.',
      'Please keep your login credentials private and notify us promptly if you believe your account has been accessed without authorization.',
    ],
  },
  {
    title: 'Your Choices',
    body: [
      'You can update account and profile information in the app, adjust care circle access, control visible LunaTag™ fields, and request assistance with account or data questions.',
      'Some records may be retained where required for security, legal, audit, billing, or operational reasons.',
    ],
  },
  {
    title: 'Contact',
    body: [
      'For privacy questions or requests, contact us at privacy@getwelluna.com.',
    ],
  },
];

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#F3EEE8] text-[#1A2E22]">
      <LandingNav />
      <main className="px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-4xl space-y-6">
          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">Welluna</p>
            <h1 className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Privacy Policy
            </h1>
            <p className="mt-3 text-base leading-7 text-[#5C6D5F]">Last updated: July 4, 2026</p>
            <p className="mt-5 text-lg leading-8 text-[#5C6D5F]">
              Welluna helps families coordinate care. This policy explains how we collect, use, protect, and share information when you use our website and app.
            </p>
          </section>

          {sections.map((section) => (
            <section key={section.title} className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
              <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">{section.title}</h2>
              <div className="mt-4 space-y-3 text-base leading-7 text-[#5C6D5F]">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
              </div>
            </section>
          ))}

          <div className="flex flex-wrap items-center gap-3">
            <Link href="/" className="inline-flex rounded-full bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]">
              Back to home
            </Link>
            <Link href="/terms" className="inline-flex rounded-full border border-[#E8E0D8] bg-white px-5 py-2.5 text-sm font-semibold text-[#315C42] transition hover:bg-[#EBF4EE]">
              Terms of Service
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
