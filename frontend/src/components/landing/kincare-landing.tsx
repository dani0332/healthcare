import Link from 'next/link';
import clsx from 'clsx';
import { LandingNav } from './landing-nav';

type LandingCard = {
  title: string;
  body: string;
  tone: string;
  icon: string;
};

const features: LandingCard[] = [
  {
    title: 'Medication Tracker',
    body: 'Track prescriptions, dosage schedules, and refill reminders in one secure place.',
    tone: 'bg-[#FDF0E8] text-[#8b4a24]',
    icon: 'M',
  },
  {
    title: 'Emergency QR Card',
    body: 'A scannable card first responders can read in seconds, always up to date.',
    tone: 'bg-[#EBF4EE] text-[#4A7A5C]',
    icon: 'Q',
  },
  {
    title: 'Care Circle',
    body: 'Invite family, aides, and doctors with role-based access and visibility.',
    tone: 'bg-[#EEF4FA] text-[#49718a]',
    icon: 'C',
  },
  {
    title: 'Appointments',
    body: 'Shared reminders for visits, follow-ups, and important care milestones.',
    tone: 'bg-[#F4EEF8] text-[#7a5d99]',
    icon: 'A',
  },
  {
    title: 'Document Vault',
    body: 'Keep insurance cards, prescriptions, and legal documents secure and accessible.',
    tone: 'bg-[#FFF5E7] text-[#b2752b]',
    icon: 'D',
  },
  {
    title: 'AI Care Assistant',
    body: 'Ask questions about care, medications, and next steps with secure context.',
    tone: 'bg-[#E8F8F2] text-[#2c8c73]',
    icon: 'AI',
  },
];

const steps = [
  {
    n: '01',
    title: 'Create a care profile',
    desc: 'Add health details, conditions, and emergency contacts in a few minutes.',
  },
  {
    n: '02',
    title: 'Invite your circle',
    desc: 'Add family members and caregivers with the right level of access.',
  },
  {
    n: '03',
    title: 'Stay coordinated',
    desc: 'Share notes, track medications, and keep everyone on the same page.',
  },
];

const testimonials = [
  {
    quote:
      'For the first time, all three of us siblings are actually on the same page about Mom\'s care. No more missed appointment phone calls.',
    attribution: 'Sarah K., caregiver',
    initials: 'SK',
  },
  {
    quote:
      'When the paramedics arrived, they scanned the QR card and immediately knew Dad\'s medications and allergies.',
    attribution: 'Thomas M., son and caregiver',
    initials: 'TM',
  },
  {
    quote:
      'I was drowning in sticky notes and missed appointments. Now everything is just there and I feel calmer.',
    attribution: 'Margaret R., family caregiver',
    initials: 'MR',
  },
];

type Props = {
  fontClassName: string;
};

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FeatureIcon({ tone, label }: { tone: string; label: string }) {
  return (
    <div className={clsx('flex h-10 w-10 items-center justify-center rounded-full text-xs font-semibold', tone)} aria-hidden>
      {label}
    </div>
  );
}

export function KinCareLanding({ fontClassName }: Props) {
  return (
    <div className={`${fontClassName} min-h-screen bg-[#f3eee8] text-[#1A2E22]`}>
      <LandingNav />

      <main>
        <section className="relative overflow-hidden bg-[#f3eee8] pb-16 pt-10 sm:pb-24 sm:pt-14">
          <div className="pointer-events-none absolute -right-[28%] -top-[42%] h-[min(120vw,640px)] w-[min(120vw,640px)] rounded-full bg-[#e4efe7]" aria-hidden />

          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 sm:px-6 lg:grid-cols-5 lg:gap-10 lg:px-8">
            <div className="flex flex-col justify-center lg:col-span-3">
              <p className="mb-5 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#4A7A5C]">
                <span className="inline-flex h-2 w-2 rounded-full bg-[#7BAE8A] ring-4 ring-[#EBF4EE]" aria-hidden />
                Trusted by caregiving families
              </p>

              <h1 className="max-w-xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[40px] font-medium leading-[1.08] tracking-[-0.02em] text-[#1A2E22] lg:text-[64px]">
                Care, coordinated.
                <br />
                Family, connected.
              </h1>

              <p className="mt-6 max-w-lg text-[18px] leading-[1.75] text-[#5C6D5F] sm:text-[20px]">
                KinCare brings your whole family together to manage medications, appointments, and daily care
                securely and beautifully.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link href="/signup" className="inline-flex items-center justify-center rounded-full bg-[#7BAE8A] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#6a9d79]">
                  Start for free
                </Link>
                <a href="#how-it-works" className="text-sm text-[#5C6D5F] underline underline-offset-2 transition hover:text-[#1A2E22]">
                  See how it works
                </a>
              </div>

              <div className="mt-10 flex flex-wrap gap-3 sm:gap-4">
                {['HIPAA Secure', 'Free forever', 'No credit card'].map((label) => (
                  <span key={label} className="inline-flex items-center gap-2 rounded-full border border-[#e8e0d8] bg-white/80 px-3 py-1.5 text-sm text-[#5C6D5F] shadow-sm backdrop-blur-sm">
                    <CheckIcon />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:col-span-2 lg:mx-0 lg:max-w-none lg:pt-6">
              <div className="relative rounded-2xl border border-[#e8e0d8] bg-white p-5 shadow-[0_24px_60px_-12px_rgba(26,46,34,0.12)] transition hover:-translate-y-0.5 sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-sm font-semibold text-[#4A7A5C]">
                    EP
                  </div>
                  <div>
                    <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">
                      Eleanor Patterson, 82
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {['Diabetes', 'Hypertension', 'Glaucoma'].map((t) => (
                        <span key={t} className="rounded-full bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-medium text-[#8b4a24]">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2">
                  {[
                    ['5', 'Meds'],
                    ['2', 'Appts'],
                    ['3', 'Family'],
                  ].map(([n, label]) => (
                    <div key={label} className="rounded-xl border border-[#e8e0d8] bg-[#f3eee8] px-2 py-3 text-center">
                      <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-semibold text-[#1A2E22]">
                        {n}
                      </p>
                      <p className="text-xs text-[#5C6D5F]">{label}</p>
                    </div>
                  ))}
                </div>

                <button type="button" className="mt-4 w-full rounded-xl bg-[#7BAE8A] py-2.5 text-sm font-semibold text-white transition hover:bg-[#6a9d79]">
                  QR Card
                </button>
              </div>

              <div className="absolute -bottom-2 left-0 z-10 max-w-[220px] rounded-xl border border-[#e8e0d8] bg-white p-3 shadow-lg sm:-left-4 sm:-bottom-4 sm:max-w-[240px] sm:p-4">
                <div className="border-l-4 border-[#7BAE8A] pl-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[#4A7A5C]">Medication reminder</p>
                  <p className="mt-1 text-sm text-[#1A2E22]">Metformin 500mg - 8:00 AM</p>
                </div>
              </div>

              <div className="absolute -right-1 top-2 z-10 max-w-[200px] rounded-xl border border-[#e8e0d8] bg-white p-3 shadow-md sm:-right-4 sm:top-0 sm:max-w-[220px]">
                <p className="text-xs font-semibold text-[#1A2E22]">Margaret added a note</p>
                <p className="mt-0.5 text-xs text-[#5C6D5F]">2 min ago</p>
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-[#e8e0d8] bg-white py-12 sm:py-14">
          <div className="mx-auto max-w-6xl px-5 text-center sm:px-6">
            <p className="text-[17px] leading-[1.75] text-[#5C6D5F]">Trusted by caregiving families across the country</p>
            <div className="mt-10 grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
              {[
                { big: '53M+', sub: 'Caregivers in the US' },
                { big: '1 in 5', sub: 'Adults provide eldercare' },
                { big: 'HIPAA', sub: 'Compliant & encrypted' },
                { big: 'Free', sub: 'For all families' },
                { big: '5★', sub: 'From beta families' },
              ].map((item) => (
                <div key={item.sub} className="text-center">
                  <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium tracking-[-0.02em] text-[#7BAE8A] sm:text-[32px] lg:text-[36px]">
                    {item.big}
                  </p>
                  <p className="mt-1 text-sm leading-[1.75] text-[#5C6D5F]">{item.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="scroll-mt-24 bg-[#f3eee8] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#4A7A5C]">Everything you need</p>
            <h2 className="mt-3 max-w-3xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] lg:text-[40px]">
              One place for everything about their care
            </h2>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((feature) => (
                <article key={feature.title} className="rounded-2xl border border-[#e8e0d8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                  <FeatureIcon tone={feature.tone} label={feature.icon} />
                  <h3 className="mt-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-[17px] leading-[1.75] text-[#5C6D5F]">{feature.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#4A7A5C]">Simple to start</p>
            <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] lg:text-[40px]">
              Up and running in minutes
            </h2>

            <div className="mt-14 flex flex-col gap-12 md:mt-16 md:flex-row md:items-start">
              {steps.map((step, index) => (
                <div key={step.n} className="relative flex-1">
                  <span className="pointer-events-none absolute -left-1 -top-8 select-none font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[120px] font-medium leading-none text-[#7BAE8A]/[0.12] sm:text-[140px]" aria-hidden>
                    {step.n}
                  </span>
                  <div className="relative">
                    <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-2xl">
                      {step.title}
                    </h3>
                    <p className="mt-3 text-[17px] leading-[1.75] text-[#5C6D5F]">{step.desc}</p>
                  </div>
                  {index < steps.length - 1 ? (
                    <div className="mt-8 hidden border-t-2 border-dashed border-[#7BAE8A] opacity-45 md:block" aria-hidden />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="testimonials" className="scroll-mt-24 bg-[#EBF4EE] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#4A7A5C]">From caregiving families</p>
            <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] lg:text-[40px]">
              The difference it makes
            </h2>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {testimonials.map((testimonial) => (
                <blockquote key={testimonial.initials} className="overflow-hidden rounded-2xl border border-[#e8e0d8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-8">
                  <p className="border-l-2 border-[#7BAE8A] pl-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg italic leading-[1.75] text-[#1A2E22]">
                    {testimonial.quote}
                  </p>
                  <footer className="mt-6 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3EEE8] text-xs font-bold text-[#5C6D5F]">
                      {testimonial.initials}
                    </div>
                    <cite className="not-italic text-sm font-semibold text-[#1A2E22]">{testimonial.attribution}</cite>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#7BAE8A] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-white sm:text-[40px]">
              Your family deserves a better way to care.
            </h2>
            <p className="mt-5 text-[17px] leading-[1.75] text-white/80">
              Free for families. Always. HIPAA-compliant. No credit card needed.
            </p>
            <Link href="/signup" className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-10 py-4 text-base font-semibold text-[#4A7A5C] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              Start for free today
            </Link>
            <p className="mt-5 text-sm text-white/70">Join thousands of caregiving families</p>
          </div>
        </section>

        <footer className="border-t border-white/10 bg-[#1A2E22] py-14 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-8 lg:px-8">
            <div>
              <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl tracking-[-0.02em]">
                <span className="font-semibold text-[#7BAE8A]">Kin</span>
                <span className="font-normal text-white">Care</span>
              </p>
              <p className="mt-3 max-w-xs text-sm leading-[1.75] text-white/70">
                Care, coordinated. Family, connected.
              </p>
              <p className="mt-6 text-xs text-white/50">© 2026 KinCare. All rights reserved.</p>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Product</p>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  ['Features', '#features'],
                  ['How it works', '#how-it-works'],
                  ['Pricing', '/pricing'],
                  ['Security', '/hipaa'],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/70 transition hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Company</p>
              <ul className="mt-4 space-y-2 text-sm">
                {['About', 'Blog', 'Careers', 'Press', 'Contact'].map((label) => (
                  <li key={label}>
                    <a href="#cta" className="text-white/70 transition hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Legal</p>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  ['Privacy Policy', '/privacy'],
                  ['HIPAA Notice', '/hipaa'],
                  ['Terms of Use', '/terms'],
                  ['Business Associate Agreement', '/baa'],
                  ['Accessibility', '/accessibility'],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/70 transition hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </footer>
      </main>
    </div>
  );
}
