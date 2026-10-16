import type { Metadata } from 'next';
import { Link } from '@/i18n/navigation';
import { LandingFooter } from '@/components/landing/landing-footer';
import { LandingNav } from '@/components/landing/landing-nav';

export const metadata: Metadata = {
  title: 'Contact Welluna',
  description: 'Contact the Welluna team for support, privacy, and account questions.',
};

const contactOptions = [
  {
    icon: '✉',
    title: 'Email Us',
    detail: 'support@getwelluna.com',
    description: 'We reply within 1–2 business days.',
    href: 'mailto:support@getwelluna.com',
  },
  {
    icon: '◷',
    title: 'Support Hours',
    detail: 'Mon–Fri, 9am–6pm ET',
    description: 'Excluding major holidays.',
  },
  {
    icon: '▢',
    title: 'In-App Help',
    detail: 'Chat with Julia 24/7',
    description: 'Our AI assistant is always available.',
  },
];

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-white font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1A2E22]">
      <LandingNav />
      <main className="flex-1">
        <div className="mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-5 sm:py-16 lg:px-6 lg:py-20">
          <section className="max-w-3xl py-8 sm:py-12 lg:py-14">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Get in touch</p>
            <h1 className="mt-3 text-[38px] font-semibold leading-[1.05] tracking-[-1px] text-[#1E2E28] sm:text-[52px]">
              We&apos;re here to help
            </h1>
            <p className="mt-5 text-[17px] leading-[1.7] text-[#5C6D5F] sm:text-[18px]">
              Whether you have a question about the app, need support with your caregiving journey, or just want to say hello — we&apos;d love to hear from you.
            </p>
          </section>

          <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-7 lg:p-9">
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.92fr)] lg:gap-14">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#273438]">Send us a message</p>
                <p className="mt-2 border-b border-[#E2E8E4] pb-5 text-xs text-[#6C8175]">Fill out the form below and we&apos;ll respond as quickly as we can.</p>

                <form className="mt-6 space-y-5" action="mailto:support@getwelluna.com" method="post" encType="text/plain">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="first-name" className="text-sm font-semibold text-[#273438]">First name <span className="text-[#B04A43]">*</span></label>
                      <input id="first-name" name="firstName" required placeholder="Jane" className="mt-2 h-11 w-full rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 text-sm text-[#273438] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
                    </div>
                    <div>
                      <label htmlFor="last-name" className="text-sm font-semibold text-[#273438]">Last name <span className="text-[#B04A43]">*</span></label>
                      <input id="last-name" name="lastName" required placeholder="Doe" className="mt-2 h-11 w-full rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 text-sm text-[#273438] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-email" className="text-sm font-semibold text-[#273438]">Email <span className="text-[#B04A43]">*</span></label>
                    <input id="contact-email" name="email" type="email" required placeholder="jane@example.com" className="mt-2 h-11 w-full rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 text-sm text-[#273438] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
                  </div>

                  <div>
                    <label htmlFor="contact-topic" className="text-sm font-semibold text-[#273438]">Topic <span className="text-[#B04A43]">*</span></label>
                    <div className="relative mt-2">
                      <select id="contact-topic" name="topic" defaultValue="general" className="h-11 w-full appearance-none rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 pr-11 text-sm text-[#273438] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10">
                        <option value="general">General Question</option>
                        <option value="support">Account or App Support</option>
                        <option value="privacy">Privacy and Data</option>
                        <option value="partnerships">Partnerships</option>
                      </select>
                      <svg className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6C8175]" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path d="m5 7.5 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="contact-message" className="text-sm font-semibold text-[#273438]">Message <span className="text-[#B04A43]">*</span></label>
                    <textarea id="contact-message" name="message" required rows={6} placeholder="Tell us how we can help..." className="mt-2 w-full resize-y rounded-lg border border-[#D7E0DB] bg-[#FBFCFC] px-3 py-3 text-sm leading-6 text-[#273438] outline-none transition placeholder:text-[#9AA9A2] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/10" />
                  </div>

                  <div className="flex items-start gap-3 rounded-lg border border-[#E2E8E4] bg-[#FBFCFC] p-3 text-xs text-[#6C8175]">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border border-[#AABBB0] bg-white text-[10px] text-[#108135]" aria-hidden>✓</span>
                    <span>We use your details only to respond to this message. Please do not include passwords, payment details, or sensitive medical information.</span>
                  </div>

                  <button type="submit" className="inline-flex h-11 items-center justify-center rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0D6D2D] focus:outline-none focus:ring-2 focus:ring-[#108135]/20 focus:ring-offset-2">
                    Send message
                  </button>
                </form>
              </div>

              <div>
                <h2 className="text-[28px] font-semibold leading-tight tracking-[-0.6px] text-[#273438] sm:text-[34px]">Other ways to reach us</h2>
                <p className="mt-2 text-sm leading-6 text-[#738084]">Choose the option that works best for you.</p>

                <div className="mt-6 space-y-3">
                  {contactOptions.map((option) => (
                    <div key={option.title} className="flex gap-3 rounded-xl border border-[#E4E9E6] bg-white p-4 shadow-[0_3px_12px_rgba(26,46,34,0.03)]">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#EEF2FA] text-base text-[#586E9B]" aria-hidden>{option.icon}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#273438]">{option.title}</p>
                        {option.href ? <a href={option.href} className="mt-0.5 block text-xs font-medium text-[#475B63] hover:text-[#108135]">{option.detail}</a> : <p className="mt-0.5 text-xs font-medium text-[#475B63]">{option.detail}</p>}
                        <p className="mt-1 text-[11px] text-[#8B989A]">{option.description}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-8 border-t border-[#E4E9E6] pt-6">
                  <h3 className="text-base font-semibold text-[#273438]">Looking for the app?</h3>
                  <p className="mt-2 text-xs leading-5 text-[#738084]">Download Welluna on iOS or Android to start organizing your caregiving today.</p>
                  <Link href="/faq" className="mt-3 inline-flex text-xs font-semibold text-[#108135] underline-offset-4 hover:underline">
                    Learn more about the app <span className="ml-1" aria-hidden>→</span>
                  </Link>
                </div>
              </div>
            </div>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
