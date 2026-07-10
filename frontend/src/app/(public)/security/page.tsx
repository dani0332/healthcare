import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';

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

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#F3EEE8]">
      <LandingNav />
      <main className="mx-auto max-w-4xl px-5 py-14 sm:px-6 lg:px-8">
        <section className="rounded-[1.5rem] border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#315C42]">Security</p>
          <h1 className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
            Your family&apos;s information, protected the way it should be.
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#5C6D5F]">
            Caregiving means trusting a tool with some of the most personal information there is — medications,
            diagnoses, appointments, financial details. We don&apos;t take that lightly. Here&apos;s exactly how we protect it.
          </p>

          <div className="mt-9 grid gap-4">
            {sections.map((section) => (
              <article key={section.title} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-5">
                <h2 className="text-lg font-bold text-[#1A2E22]">{section.title}</h2>
                <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{section.body}</p>
              </article>
            ))}
          </div>

          <div className="mt-8 rounded-xl border border-[#dbe7dd] bg-[#F4F8F5] p-5 text-sm leading-6 text-[#2d5c3d]">
            To report a security concern, email{' '}
            <a href="mailto:security@getwelluna.com" className="font-semibold underline underline-offset-4">
              security@getwelluna.com
            </a>
            .
          </div>
        </section>
      </main>
    </div>
  );
}
