import type { Metadata } from 'next';
import { LandingNav } from '@/components/landing/landing-nav';

export const metadata: Metadata = {
  title: 'Security - Welluna',
  description: 'How Welluna protects family care information.',
};

const sections = [
  {
    title: 'Data protection',
    body: 'Welluna uses encrypted connections in transit and encrypted storage for sensitive care information. Access to production systems is limited to authorized personnel who need it to operate and support the service.',
  },
  {
    title: 'Account security',
    body: 'Accounts are protected with secure password requirements, email verification, and session controls. Administrative access is separated from family accounts and monitored through audit activity.',
  },
  {
    title: 'Role-based sharing',
    body: 'Care circle members receive only the access granted to them. View-only roles are restricted from making changes, and family owners can manage who belongs in a care circle.',
  },
  {
    title: 'Operational safeguards',
    body: 'We review access patterns, investigate unusual activity, and keep production configuration separate from local development environments. Security issues are handled with priority because families rely on this information being available and accurate.',
  },
  {
    title: 'Medical privacy',
    body: 'Welluna is designed to be HIPAA-aligned for family caregiving workflows. We avoid selling personal health information and continue improving privacy safeguards as the product grows.',
  },
];

export default function SecurityPage() {
  return (
    <div className="min-h-screen bg-[#F3EEE8]">
      <LandingNav />
      <main className="mx-auto max-w-4xl px-5 py-14 sm:px-6 lg:px-8">
        <section className="rounded-[1.5rem] border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-10">
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-[#4A7A5C]">Security</p>
          <h1 className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium tracking-[-0.03em] text-[#1A2E22]">
            Protecting the information families depend on
          </h1>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#5C6D5F]">
            Welluna is built for sensitive caregiving information: medications, appointments, emergency contacts,
            documents, and daily care notes. Security is part of how we design, build, and operate the product.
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
