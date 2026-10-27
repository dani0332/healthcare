import type { Metadata } from 'next';
import Link from 'next/link';
import { LandingNav } from '@/components/landing/landing-nav';
import { ManagedContent } from '@/components/shared/managed-content';
import { LandingFooter } from '@/components/landing/landing-footer';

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
    title: 'Cookies and Product Analytics',
    body: [
      'Welluna always uses strictly necessary cookies to keep your session secure and remember your preferences. These cannot be turned off without breaking sign-in.',
      'If you accept cookies, we also measure which parts of the app are used so we can improve them. This never includes health information: no medications, symptoms, vitals, documents, notes, or the names of the people you care for. Page addresses are reduced to a generic form before they are sent, so an address identifying one record becomes a pattern rather than that record. We do not record your screen, and we do not capture what you click or type.',
      'Measurement is linked to an account identifier rather than your name or email address. You can decline from the cookie notice, and declining later stops collection and opts this browser out. We also honour your browser’s Do Not Track setting.',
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

export default async function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]">
      <LandingNav />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-5 sm:py-16 lg:px-6">
          <section className="border-b border-[#E6EDEB] pb-10 sm:pb-14">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Legal</p>
            <h1 className="mt-3 text-[36px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[48px]">
              Privacy Policy
            </h1>
            <p className="mt-4 text-[14px] leading-6 text-[#778E88]">Last updated: July 4, 2026</p>
            <p className="mt-6 max-w-3xl text-[18px] leading-[1.6] text-[#5C6D5F]">
              Welluna helps families coordinate care. This policy explains how we collect, use, protect, and share information when you use our website and app.
            </p>
          </section>

          <ManagedContent
            slug="legal.privacy"
            fallback={
              <>
                {sections.map((section) => (
                  <section key={section.title} className="border-b border-[#E6EDEB] py-10 last:border-b-0 sm:py-12">
                    <h2 className="text-[26px] font-semibold leading-[1.2] tracking-[-0.5px] text-[#1E2E28]">{section.title}</h2>
                    <div className="mt-5 max-w-4xl space-y-4 text-[16px] leading-[1.75] text-[#5C6D5F]">
                      {section.body.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  </section>
                ))}
              </>
            }
          />

          <div className="flex flex-wrap items-center gap-3 pt-8">
            <Link href="/" className="inline-flex rounded-[8px] bg-[#108135] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0D6D2D]">
              Back to home
            </Link>
            <Link href="/terms" className="inline-flex rounded-[8px] border border-[#E1F0E4] bg-white px-5 py-3 text-sm font-semibold text-[#108135] transition hover:bg-[#F7FBF8]">
              Terms of Service
            </Link>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
