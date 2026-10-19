import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { LandingFooter } from '@/components/landing/landing-footer';
import { LandingNav } from '@/components/landing/landing-nav';
import { ContactForm } from '@/components/landing/contact-form';

export const metadata: Metadata = {
  title: 'Contact Welluna',
  description: 'Contact the Welluna team for support, privacy, and account questions.',
};

const quickLinks = [
  { label: 'Browse the FAQ', href: '/faq' },
  { label: 'Compare plans and pricing', href: '/pricing' },
  { label: 'Add Welluna to your home screen', href: '/faq' },
  { label: 'Delete my account', href: '/settings' },
];

const reassuranceItems = [
  { title: 'A real person, every time', body: 'Every message is read and answered by the Welluna team.' },
  { title: 'Your information stays private', body: 'We only use what you send us to help with your request.' },
  { title: 'Built for families', body: "We know caregiving is demanding. We'll keep things simple." },
];

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]">
      <LandingNav />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-5 sm:py-16 lg:px-6 lg:py-20">
          <section className="max-w-4xl py-4 sm:py-8">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Contact us</p>
            <h1 className="mt-3 text-[38px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[52px]">
              We&apos;re here to help, every step of the way.
            </h1>
            <p className="mt-5 max-w-3xl text-[17px] leading-[1.7] text-[#5C6D5F] sm:text-[18px]">
              Questions about your plan, your Care Circle, or a LunaTag? Send us a message and a real person from the Welluna team will get back to you.
            </p>
          </section>

          <section className="mt-8 rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-7 lg:p-9">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(320px,0.82fr)] lg:gap-14">
              <div>
                <h2 className="text-2xl font-semibold text-[#1A2E22]">Send us a message</h2>
                <p className="mt-2 border-b border-[#E2E8E4] pb-5 text-sm leading-6 text-[#6C8175]">Fill out the form and we&apos;ll reply by email. All fields are required.</p>
                <ContactForm />
              </div>

              <aside className="border-t border-[#E2E8E4] pt-8 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
                <h2 className="text-2xl font-semibold leading-tight text-[#1A2E22]">Our team is happy to help, however you&apos;d like to connect.</h2>

                <div className="mt-7 space-y-4">
                  <article className="rounded-2xl border border-[#DCE8E0] bg-[#F7FBF8] p-4">
                    <h3 className="text-sm font-semibold text-[#1A2E22]">Write to us</h3>
                    <a href="mailto:support@getwelluna.com" className="mt-1 block text-sm font-semibold text-[#108135] hover:underline">support@getwelluna.com</a>
                    <p className="mt-1 text-xs leading-5 text-[#6C8175]">Send us a note anytime. A member of our team will reply within 1–2 business days.</p>
                  </article>

                  <article className="rounded-2xl border border-[#DCE8E0] bg-white p-4">
                    <h3 className="text-sm font-semibold text-[#1A2E22]">When we&apos;re here</h3>
                    <p className="mt-1 text-sm font-medium text-[#315C42]">Monday to Friday, 9am to 5pm ET</p>
                    <p className="mt-1 text-xs leading-5 text-[#6C8175]">We take major holidays off to be with our own families.</p>
                  </article>
                </div>

                <div className="mt-8 border-t border-[#E2E8E4] pt-6">
                  <h3 className="text-base font-semibold text-[#1A2E22]">Looking for a quick answer?</h3>
                  <ul className="mt-3 space-y-2 text-sm">
                    {quickLinks.map((item) => <li key={item.label}><Link href={item.href} className="text-[#108135] underline-offset-4 hover:underline">{item.label} <span aria-hidden>→</span></Link></li>)}
                  </ul>
                </div>

                <div className="mt-8 rounded-2xl border border-[#E4B4AD] bg-[#FDF4F2] p-4">
                  <h3 className="text-sm font-semibold text-[#7A3D32]">In a medical emergency?</h3>
                  <p className="mt-1 text-xs leading-5 text-[#7A3D32]">Welluna can&apos;t respond to emergencies. If someone needs urgent medical help, call 911 right away.</p>
                </div>
              </aside>
            </div>
          </section>

          <section className="mt-8 grid gap-4 md:grid-cols-3">
            {reassuranceItems.map((item) => (
              <article key={item.title} className="rounded-2xl border border-[#DCE8E0] bg-[#F7FBF8] p-5">
                <h2 className="text-base font-semibold text-[#1A2E22]">{item.title}</h2>
                <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{item.body}</p>
              </article>
            ))}
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
