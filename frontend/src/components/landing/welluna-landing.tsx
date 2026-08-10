"use client";

import { FormEvent, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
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
    title: 'LunaTag™',
    body: 'A QR code any first responder can scan in seconds. No app, no login, no delay. Medications, allergies, blood type, and emergency contacts stay easy to find.',
    tone: 'bg-[#EBF4EE] text-[#315C42]',
    icon: 'QR',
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
    <div className={clsx('flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold', tone)} aria-hidden>
      {label}
    </div>
  );
}

export function WellunaLanding({ fontClassName }: Props) {
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);
  const [popupOpen, setPopupOpen] = useState(false);
  const [waitlistErrors, setWaitlistErrors] = useState<Record<string, string>>({});

  function handleWaitlistSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const consent = form.get('consent') === 'on';
    const errors: Record<string, string> = {};
    if (!firstName) errors.firstName = 'First name is required.';
    if (!lastName) errors.lastName = 'Last name is required.';
    if (!email) errors.email = 'Email address is required.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'Enter a valid email address.';
    if (!consent) errors.consent = 'Please agree to receive product updates.';
    setWaitlistErrors(errors);
    if (Object.keys(errors).length === 0) setWaitlistSubmitted(true);
  }

  return (
    <div className={`${fontClassName} min-h-screen bg-[#f3eee8] text-[#1A2E22]`}>
      <LandingNav />

      <main>
        <section className="relative overflow-hidden bg-[#f3eee8] pb-16 pt-10 sm:pb-24 sm:pt-14">
          <div className="pointer-events-none absolute -right-[28%] -top-[42%] h-[min(120vw,640px)] w-[min(120vw,640px)] rounded-full bg-[#e4efe7]" aria-hidden />

          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 sm:px-6 lg:grid-cols-5 lg:gap-10 lg:px-8">
            <div className="flex flex-col justify-center lg:col-span-3">
              <p className="mb-5 flex flex-wrap items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">
                <span className="inline-flex h-2 w-2 rounded-full bg-[#3B6B4E] ring-4 ring-[#EBF4EE]" aria-hidden />
                Trusted by caregiving families
              </p>

              <h1 className="max-w-xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[40px] font-medium leading-[1.08] tracking-[-0.02em] text-[#1A2E22] lg:text-[64px]">
                Care, coordinated.
                <br />
                Family, connected.
              </h1>

              <p className="mt-6 max-w-lg text-[18px] leading-[1.75] text-[#5C6D5F] sm:text-[20px]">
                Welluna brings your whole family together to manage medications, appointments, and daily care
                securely and beautifully.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <button type="button" onClick={() => setPopupOpen(true)} className="inline-flex items-center justify-center rounded-full bg-[#3B6B4E] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#315C42]">
                  popup
                </button>
                <Link href="/signup" className="inline-flex items-center justify-center rounded-full bg-[#3B6B4E] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#315C42]">
                  Start for free
                </Link>
                <a href="#waitlist" className="inline-flex items-center justify-center rounded-full bg-[#3B6B4E] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#315C42]">
                  Join the Waitlist
                </a>
                <a href="#how-it-works" className="text-sm text-[#5C6D5F] underline underline-offset-2 transition hover:text-[#1A2E22]">
                  See how it works
                </a>
              </div>

              <div className="mt-10 flex flex-wrap gap-3 sm:gap-4">
                {['HIPAA-aligned', 'Free forever', 'No credit card'].map((label) => (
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
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-sm font-semibold text-[#315C42]">
                    EP
                  </div>
                  <div>
                    <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">
                      Eleanor Patterson, 82
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {['Diabetes', 'Hypertension', 'Glaucoma'].map((t) => (
                        <span key={t} className="rounded-full bg-[#FDF0E8] px-2.5 py-0.5 text-sm font-medium text-[#8b4a24]">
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
                      <p className="text-sm text-[#5C6D5F]">{label}</p>
                    </div>
                  ))}
                </div>

                <button type="button" className="mt-4 w-full rounded-xl bg-[#3B6B4E] py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]">
                  LunaTag™
                </button>
              </div>

              <div className="absolute -bottom-2 left-0 z-10 max-w-[220px] rounded-xl border border-[#e8e0d8] bg-white p-3 shadow-lg sm:-left-4 sm:-bottom-4 sm:max-w-[240px] sm:p-4">
                <div className="border-l-4 border-[#3B6B4E] pl-3">
                  <p className="text-sm font-semibold uppercase tracking-wide text-[#315C42]">Medication reminder</p>
                  <p className="mt-1 text-sm text-[#1A2E22]">Metformin 500mg - 8:00 AM</p>
                </div>
              </div>

              <div className="absolute -right-1 top-2 z-10 max-w-[200px] rounded-xl border border-[#e8e0d8] bg-white p-3 shadow-md sm:-right-4 sm:top-0 sm:max-w-[220px]">
                <p className="text-sm font-semibold text-[#1A2E22]">Margaret added a note</p>
                <p className="mt-0.5 text-sm text-[#5C6D5F]">2 min ago</p>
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
                { big: 'HIPAA', sub: 'Aligned & encrypted' },
                { big: 'Free', sub: 'For all families' },
                { big: '5★', sub: 'From beta families' },
              ].map((item) => (
                <div key={item.sub} className="text-center">
                  <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium tracking-[-0.02em] text-[#3B6B4E] sm:text-[32px] lg:text-[36px]">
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
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">Everything you need</p>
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
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">Simple to start</p>
            <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] lg:text-[40px]">
              Up and running in minutes
            </h2>

            <div className="mt-14 flex flex-col gap-12 md:mt-16 md:flex-row md:items-start">
              {steps.map((step, index) => (
                <div key={step.n} className="relative flex-1">
                  <span className="pointer-events-none absolute -left-1 -top-8 select-none font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[120px] font-medium leading-none text-[#3B6B4E]/[0.12] sm:text-[140px]" aria-hidden>
                    {step.n}
                  </span>
                  <div className="relative">
                    <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.02em] text-[#1A2E22] sm:text-2xl">
                      {step.title}
                    </h3>
                    <p className="mt-3 text-[17px] leading-[1.75] text-[#5C6D5F]">{step.desc}</p>
                  </div>
                  {index < steps.length - 1 ? (
                    <div className="mt-8 hidden border-t-2 border-dashed border-[#3B6B4E] opacity-45 md:block" aria-hidden />
                  ) : null}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="testimonials" className="scroll-mt-24 bg-[#EBF4EE] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">From caregiving families</p>
            <h2 className="mt-3 max-w-2xl font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] lg:text-[40px]">
              The difference it makes
            </h2>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {testimonials.map((testimonial) => (
                <blockquote key={testimonial.initials} className="overflow-hidden rounded-2xl border border-[#e8e0d8] bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-8">
                  <p className="border-l-2 border-[#3B6B4E] pl-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg italic leading-[1.75] text-[#1A2E22]">
                    {testimonial.quote}
                  </p>
                  <footer className="mt-6 flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F3EEE8] text-sm font-bold text-[#5C6D5F]">
                      {testimonial.initials}
                    </div>
                    <cite className="not-italic text-sm font-semibold text-[#1A2E22]">{testimonial.attribution}</cite>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        <section id="waitlist" className="scroll-mt-24 bg-[#ffffff] py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-5 sm:px-6">
            <div className="rounded-3xl border border-[#e8e0d8] bg-white p-6 shadow-[0_24px_60px_-12px_rgba(26,46,34,0.12)] sm:p-10">
              <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">Early access</p>
              <h2 className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[30px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] sm:text-[40px]">Join the Welluna Waitlist</h2>
              <p className="mt-4 max-w-2xl text-[17px] leading-[1.75] text-[#5C6D5F]">Be among the first to hear about our progress and get notified when early access becomes available.</p>
              {waitlistSubmitted ? (
                <p className="mt-8 rounded-2xl bg-[#EBF4EE] p-5 text-[17px] leading-[1.75] text-[#315C42]" role="status">Thanks for joining the Welluna waitlist! We&apos;ll keep you updated on our progress and let you know as soon as early access is available.</p>
              ) : (
                <form className="mt-8 space-y-5" noValidate onSubmit={handleWaitlistSubmit}>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {[['firstName', 'First Name'], ['lastName', 'Last Name']].map(([name, label]) => (
                      <div key={name}><label htmlFor={name} className="text-sm font-semibold text-[#1A2E22]">{label}</label><input id={name} name={name} type="text" aria-invalid={Boolean(waitlistErrors[name])} aria-describedby={waitlistErrors[name] ? name + '-error' : undefined} className="mt-2 w-full rounded-xl border border-[#d8d0c8] bg-[#fdfbf9] px-4 py-3 text-[#1A2E22] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20" />{waitlistErrors[name] ? <p id={name + '-error'} className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors[name]}</p> : null}</div>
                    ))}
                  </div>
                  <div><label htmlFor="waitlist-email" className="text-sm font-semibold text-[#1A2E22]">Email Address</label><input id="waitlist-email" name="email" type="email" aria-invalid={Boolean(waitlistErrors.email)} aria-describedby={waitlistErrors.email ? 'email-error' : undefined} className="mt-2 w-full rounded-xl border border-[#d8d0c8] bg-[#fdfbf9] px-4 py-3 text-[#1A2E22] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20" />{waitlistErrors.email ? <p id="email-error" className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors.email}</p> : null}</div>
                  <div><label className="flex items-start gap-3 text-sm leading-6 text-[#5C6D5F]"><input name="consent" type="checkbox" className="mt-1 h-4 w-4 accent-[#3B6B4E]" aria-invalid={Boolean(waitlistErrors.consent)} /><span>I agree to receive product updates and announcements.</span></label>{waitlistErrors.consent ? <p className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors.consent}</p> : null}</div>
                  <button type="submit" className="inline-flex w-full items-center justify-center rounded-full bg-[#3B6B4E] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#315C42] sm:w-auto">Join the Waitlist</button>
                </form>
              )}
            </div>
          </div>
        </section>

        {popupOpen ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/60 p-4" role="dialog" aria-modal="true" aria-labelledby="waitlist-popup-title">
            <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl sm:p-10">
              <div className="flex items-start justify-between gap-4"><div><p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">Early access</p><h2 id="waitlist-popup-title" className="mt-3 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[30px] font-medium leading-tight tracking-[-0.02em] text-[#1A2E22] sm:text-[40px]">Join the Welluna Waitlist</h2></div><button type="button" onClick={() => setPopupOpen(false)} aria-label="Close waitlist popup" className="rounded-full px-3 py-1 text-2xl leading-none text-[#5C6D5F] transition hover:bg-[#EBF4EE] hover:text-[#1A2E22]">&times;</button></div>
              <p className="mt-4 text-[17px] leading-[1.75] text-[#5C6D5F]">Be among the first to hear about our progress and get notified when early access becomes available.</p>
              {waitlistSubmitted ? <p className="mt-8 rounded-2xl bg-[#EBF4EE] p-5 text-[17px] leading-[1.75] text-[#315C42]" role="status">Thanks for joining the Welluna waitlist! We&apos;ll keep you updated on our progress and let you know as soon as early access is available.</p> : <form className="mt-8 space-y-5" noValidate onSubmit={handleWaitlistSubmit}>
                <div className="grid gap-5 sm:grid-cols-2"><div><label htmlFor="popup-firstName" className="text-sm font-semibold text-[#1A2E22]">First Name</label><input id="popup-firstName" name="firstName" type="text" className="mt-2 w-full rounded-xl border border-[#d8d0c8] bg-[#fdfbf9] px-4 py-3 text-[#1A2E22] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20" /></div><div><label htmlFor="popup-lastName" className="text-sm font-semibold text-[#1A2E22]">Last Name</label><input id="popup-lastName" name="lastName" type="text" className="mt-2 w-full rounded-xl border border-[#d8d0c8] bg-[#fdfbf9] px-4 py-3 text-[#1A2E22] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20" /></div></div>
                <div><label htmlFor="popup-email" className="text-sm font-semibold text-[#1A2E22]">Email Address</label><input id="popup-email" name="email" type="email" className="mt-2 w-full rounded-xl border border-[#d8d0c8] bg-[#fdfbf9] px-4 py-3 text-[#1A2E22] outline-none transition focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20" /></div>
                <label className="flex items-start gap-3 text-sm leading-6 text-[#5C6D5F]"><input name="consent" type="checkbox" className="mt-1 h-4 w-4 accent-[#3B6B4E]" /><span>I agree to receive product updates and announcements.</span></label><button type="submit" className="inline-flex w-full items-center justify-center rounded-full bg-[#3B6B4E] px-8 py-3.5 text-base font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#315C42]">Join the Waitlist</button>
              </form>}
            </div>
          </div>
        ) : null}

        <section className="bg-[#3B6B4E] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[28px] font-medium leading-tight tracking-[-0.02em] text-white sm:text-[40px]">
              Your family deserves a better way to care.
            </h2>
            <p className="mt-5 text-[17px] leading-[1.75] text-white/80">
              Free for families. Always. HIPAA-aligned. No credit card needed.
            </p>
            <Link href="/signup" className="mt-8 inline-flex items-center justify-center rounded-full bg-white px-10 py-4 text-base font-semibold text-[#315C42] shadow-md transition hover:-translate-y-0.5 hover:shadow-lg">
              Start for free today
            </Link>
            <p className="mt-5 text-sm text-white/90">Join thousands of caregiving families</p>
          </div>
        </section>

        <footer className="border-t border-white/10 bg-[#1A2E22] py-14 text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-8 lg:px-8">
            <div>
              <Image
                src="/footer.png"
                alt="Welluna"
                width={520}
                height={120}
                className="h-auto w-[178px] object-contain"
              />
              <p className="mt-3 max-w-xs text-sm leading-[1.75] text-white/90">
                Care, coordinated. Family, connected.
              </p>
              <p className="mt-6 text-sm leading-6 text-white/90">© 2026 Welluna. All rights reserved.</p>
            </div>

            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-white/90">Product</p>
              <ul className="mt-4 space-y-2 text-base">
                {[
                  ['Features', '#features'],
                  ['How it works', '#how-it-works'],
                  ['Pricing', '/pricing'],
                  ['Security', '/security'],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/90 transition hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-white/90">Company</p>
              <ul className="mt-4 space-y-2 text-base">
                {[
                  ['About', '/about'],
                  ['Blog', '#cta'],
                  ['Careers', '/careers'],
                  ['Contact', 'mailto:contact@getwelluna.com'],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/90 transition hover:text-white">
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-sm font-semibold uppercase tracking-wide text-white/90">Legal</p>
              <ul className="mt-4 space-y-2 text-base">
                {[
                  ['Privacy Policy', '/privacy'],
                  ['Terms of Use', '/terms'],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/90 transition hover:text-white">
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
