import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';
import { LandingFooter } from '@/components/landing/landing-footer';
import { ManagedContent } from '@/components/shared/managed-content';

export const metadata: Metadata = {
  title: 'Security - Welluna',
  description: 'How Welluna protects family care information.',
};

const sections = [
  {
    title: 'Protected',
    body: "Your information is encrypted at every stage — while it's stored, and while it's moving between your device and ours — using AES-256 encryption, the same standard used by banks and financial institutions. Nothing you store in Welluna sits unprotected.",
  },
  {
    title: 'Private',
    body: "Your family's information belongs to your family — not to us, and not for sale. We do not sell your data, ever. You control exactly who can see it: only the people you explicitly invite into your care circle can access it, and you can adjust or revoke that access at any time. You can also request a copy of your data or ask us to delete it whenever you choose.",
  },
  {
    title: 'Secure',
    body: 'Welluna is built on enterprise-grade cloud infrastructure with multiple layers of protection and redundancy behind it. We hold our technology partners to strict security standards, and we continue to invest in that infrastructure as we grow.',
  },
  {
    title: 'Data protection',
    body: 'Welluna uses encrypted connections for data in transit and encrypted storage for sensitive care information. Access to production systems is limited to the people who need it to build, operate, and support the service.',
  },
  {
    title: 'Account security',
    body: 'Every login requires multi-factor authentication — a verification code sent to your email by default, with the option to use an authenticator app instead — so access to your account never relies on a password alone. Sessions automatically time out after a period of inactivity, and administrative access is kept separate from family accounts and tracked through audit logging.',
  },
  {
    title: 'Role-based sharing',
    body: "Care circle members only see what they've been given access to. View-only members can see care information without being able to make changes, and the family owner controls who is part of the care circle at all times.",
  },
  {
    title: 'Operational safeguards',
    body: 'Administrative activity is logged and auditable, and production systems are kept separate from development environments. Security issues are treated as a priority — families rely on this information being available and accurate when they need it.',
  },
  {
    title: 'Medical privacy',
    body: "Welluna is designed to be HIPAA-aligned in how it supports family caregiving — not as a substitute for your medical providers' own records. We do not sell personal health information, and we continue improving our privacy protections as Welluna grows.",
  },
];

export default async function SecurityPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <LandingNav />
      <main className="flex-1">
        <section className="bg-white px-4 pb-4 pt-12 sm:px-5 sm:pb-6 sm:pt-16 lg:px-6">
          <div className="mx-auto w-full max-w-[1280px]">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Security</p>
            <h1 className="mt-3 max-w-3xl text-[36px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[48px]">
              Your family&apos;s information, protected the way it should be.
            </h1>
            <p className="mt-6 max-w-2xl text-[18px] leading-[1.55] text-[#5C6D5F] sm:text-[20px]">
              Caregiving means trusting a tool with some of the most personal information there is — medications,
              diagnoses, appointments, financial details. We don&apos;t take that lightly. Here&apos;s exactly how we protect it.
            </p>
          </div>
        </section>
        <section className="bg-white px-4 pb-12 pt-0 sm:px-5 sm:pb-16 lg:px-6">
          <article className="mx-auto w-full max-w-[1280px]">
          <ManagedContent
            slug="marketing.security"
            fallback={
              <>
            <div className="mt-8 grid gap-4 lg:grid-cols-2">
              {sections.map((section) => (
                <article key={section.title} className="rounded-[14px] border border-[#E1F0E4] bg-[#F7FBF8] p-6">
                  <h2 className="text-[22px] font-semibold leading-[1.2] tracking-[-0.4px] text-[#1E2E28]">{section.title}</h2>
                  <p className="mt-3 text-[16px] leading-[1.55] text-[#5C6D5F]">{section.body}</p>
                </article>
              ))}
            </div>

            <div className="mt-8 rounded-[14px] border border-[#DCEBE0] bg-[#EBF4EE] p-6 text-[16px] leading-[1.55] text-[#2D5C3D]">
              To report a security concern, email{' '}
              <a href="mailto:security@getwelluna.com" className="font-semibold underline underline-offset-4">
                security@getwelluna.com
              </a>
              .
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
