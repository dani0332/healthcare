"use client";

import { FormEvent, useState } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import Link from 'next/link';
import Image from 'next/image';
import clsx from 'clsx';
import { LandingNav } from './landing-nav';
import { LandingFooter } from './landing-footer';

type LandingCard = {
  title: string;
  body: string;
  icon: string;
};

const features: LandingCard[] = [
  {
    title: 'Medication Tracker',
    body: 'Track prescriptions, dosage schedules, and refill reminders in one secure place.',
    icon: '/images/feature-medication-tracker.svg',
  },
  {
    title: 'LunaTag™',
    body: 'A QR code any first responder can scan in seconds. No app, no login, no delay. Medications, allergies, blood type, and emergency contacts stay easy to find.',
    icon: '/images/feature-lunatag.svg',
  },
  {
    title: 'Care Circle',
    body: 'Invite family, aides, and doctors with role-based access and visibility.',
    icon: '/images/feature-care-circle.svg',
  },
  {
    title: 'Appointments',
    body: 'Shared reminders for visits, follow-ups, and important care milestones.',
    icon: '/images/feature-appointments.svg',
  },
  {
    title: 'Document Vault',
    body: 'Keep insurance cards, prescriptions, and legal documents secure and accessible.',
    icon: '/images/feature-document-vault.svg',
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

export function WellunaLanding({ fontClassName }: Props) {
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);
  const [waitlistErrors, setWaitlistErrors] = useState<Record<string, string>>({});
  const [pageToken, setPageToken] = useState<string>();
  const [waitlistLoading, setWaitlistLoading] = useState(false);

  async function handleWaitlistSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const token = pageToken;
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
    if (!token) errors.turnstile = 'Please complete the security check and try again.';
    setWaitlistErrors(errors);
    if (Object.keys(errors).length) return;
    setWaitlistLoading(true);
    try { const response = await fetch('/api/v1/waitlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({firstName,lastName,email,consent,turnstileToken:token})}); const payload=await response.json().catch(()=>({})); if(!response.ok) throw new Error(typeof payload.message==='string'?payload.message:'Unable to join the waitlist.'); setWaitlistSubmitted(true); } catch(error){ setWaitlistErrors({form:error instanceof Error?error.message:'Unable to join the waitlist.'}); } finally { setWaitlistLoading(false); }
  }

  return (
    <div className={`${fontClassName} min-h-screen bg-white text-[#1E2E28]`}>
      <LandingNav />

      <main>
        <section className="relative min-h-[700px] overflow-hidden bg-[#E1F0E4] pt-10 sm:pt-14 lg:pt-20">
          <div className="relative mx-auto grid w-full max-w-[1280px] gap-12 px-4 sm:px-5 lg:grid-cols-12 lg:gap-12 lg:px-6">
            <div className="flex flex-col justify-center lg:col-span-5">
              <p className="mb-5 hidden flex-wrap items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">
                <span className="inline-flex h-2 w-2 rounded-full bg-[#108135] ring-4 ring-[#CDE5D3]" aria-hidden />
                Trusted by caregiving families
              </p>

              <h1 className="max-w-xl text-[40px] font-semibold leading-[1.1] tracking-[-1.4px] text-[#1E2E28] lg:text-[55px]">
                Care, coordinated.
                <br />
                Family, connected.
              </h1>

              <p className="mt-6 max-w-lg text-[18px] leading-[1.4] text-[#1E2E28] sm:text-[20px]">
                Welluna brings your whole family together to manage medications, appointments, and daily care
                securely and beautifully.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link href="/signup" className="inline-flex items-center justify-center rounded-[8px] bg-[#108135] px-6 py-[18px] text-[18px] font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0D6D2D]">
                  Get Started Free
                </Link>
                <a href="#waitlist" className="inline-flex items-center justify-center rounded-[8px] border-[1.4px] border-[#1E2E28] bg-transparent px-6 py-[18px] text-[18px] font-semibold text-[#1E2E28] shadow-sm transition hover:-translate-y-0.5">
                  Join the Waitlist
                </a>
              </div>
              <a href="#how-it-works" className="mt-4 inline-block text-sm text-[#5C6D5F] underline underline-offset-2 transition hover:text-[#1A2E22]">
                See How it Works
              </a>

              <div className="mt-10 hidden flex-wrap gap-3 sm:gap-4">
                {['HIPAA-aligned', 'Free forever', 'No credit card'].map((label) => (
                  <span key={label} className="inline-flex items-center gap-2 rounded-full border border-[#e8e0d8] bg-white/80 px-3 py-1.5 text-sm text-[#5C6D5F] shadow-sm backdrop-blur-sm">
                    <CheckIcon />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mx-auto w-full lg:col-span-7 lg:mx-0">
              <div className="relative ml-auto w-full max-w-[1086px] overflow-hidden rounded-tl-[24px] lg:mr-[-320px] lg:w-[calc(100%+320px)]">
                <Image src="/images/Dashboard_temp.png" alt="Welluna care coordination dashboard" width={1086} height={923} priority className="block h-auto w-full" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[240px] bg-gradient-to-t from-[#E1F0E4] to-transparent" aria-hidden />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-[240px] bg-gradient-to-l from-[#E1F0E4] to-transparent" aria-hidden />
              </div>
            </div>
          </div>
        </section>

        <section className="border-y border-[#E6EDEB] bg-white py-12 sm:py-14">
          <div className="mx-auto w-full max-w-[1280px] px-4 text-center sm:px-5 lg:px-6">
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

        <section id="features" className="scroll-mt-24 bg-white py-16 sm:py-24">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              <div className="min-w-0 lg:h-[208px]">
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#108135]">Everything You Need</p>
                <h2 className="mt-3 max-w-[408px] text-[28px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] lg:text-[40px]">
                  <span className="block">One Place For</span>
                  <span className="block">Everything About</span>
                  <span className="block">Their Care</span>
                </h2>
              </div>
              {features.map((feature) => (
                <article key={feature.title} className="h-[290px] min-w-0 rounded-[8px] border border-[#E6EDEB] bg-white p-[30px] shadow-[0_12px_30px_rgba(30,46,40,0.04)] transition hover:-translate-y-0.5 hover:shadow-md">
                  <Image src={feature.icon} alt="" width={60} height={60} className="h-[60px] w-[60px]" />
                  <h3 className="mt-[30px] text-[18px] font-semibold leading-[30px] tracking-[-0.2px] text-[#1E2E28]">
                    {feature.title}
                  </h3>
                  <p className="mt-[24px] text-[14px] leading-[1.4] text-[#5C6D5F]">{feature.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-24 bg-[radial-gradient(circle_at_18%_58%,rgba(225,240,228,0.78)_0%,rgba(225,240,228,0.42)_22%,rgba(255,255,255,0)_55%),linear-gradient(90deg,#f7fbf8_0%,#ffffff_68%)] py-16 sm:py-24">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
            <p className="text-center text-[14px] font-normal uppercase tracking-[0.56px] text-[#108135]">Simple to start</p>
            <h2 className="mt-3 text-center text-[40px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28]">Up And Running In Minutes</h2>

            <div className="relative mx-auto mt-16 grid min-h-[420px] grid-cols-1 items-center gap-8 lg:grid-cols-[1.6fr_0.5fr_1fr] lg:gap-6">
              <div className="relative flex h-[360px] items-center justify-center">
                <Image src="/images/how-it-works-care-profile.svg" alt="Care profile illustration" width={200} height={200} className="relative z-10 h-[200px] w-[200px]" />
                <Image src="/images/how-it-works-connector-up.svg" alt="" width={414} height={205} className="pointer-events-none absolute left-[52%] top-[10%] hidden w-[59%] lg:block" />
                <Image src="/images/how-it-works-connector-horizontal.svg" alt="" width={414} height={12} className="pointer-events-none absolute left-[52%] top-1/2 hidden w-[59%] lg:block" />
                <Image src="/images/how-it-works-connector-down.svg" alt="" width={414} height={186} className="pointer-events-none absolute left-[52%] top-[39%] hidden w-[59%] lg:block" />
              </div>
              <div className="relative z-10 flex h-[360px] flex-col justify-between py-1 text-center">
                {steps.map((step) => <span key={step.n} className="bg-gradient-to-b from-[rgba(16,129,53,0.08)] to-[rgba(16,129,53,0.02)] bg-clip-text text-[90px] font-bold leading-[0.8] tracking-[-5px] text-transparent" aria-hidden>{step.n}</span>)}
              </div>
              <div className="relative z-10 flex h-[360px] flex-col justify-between py-2">
                <Image src="/images/how-it-works-arrow.svg" alt="" width={80} height={80} className="pointer-events-none absolute left-[calc(100%-80px)] top-[106px] hidden h-[52px] w-[52px] lg:block" />
                <Image src="/images/how-it-works-arrow.svg" alt="" width={80} height={80} className="pointer-events-none absolute left-[calc(100%-80px)] top-[234px] hidden h-[52px] w-[52px] lg:block" />
                {steps.map((step) => (
                  <div key={step.n} className="relative min-h-[92px]">
                    <h3 className="text-[20px] font-medium leading-[1.2] tracking-[-0.4px] text-[#1E2E28]">{step.title}</h3>
                    <p className="mt-3 max-w-[300px] text-[14px] leading-[1.4] text-[#1E2E28]">{step.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="testimonials" className="scroll-mt-24 bg-[#E1F0E4] py-16 sm:py-24">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
            <p className="text-[14px] font-semibold uppercase tracking-[0.56px] text-[#108135]">From caregiving families</p>
            <h2 className="mt-3 text-[32px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] lg:text-[40px]">The Difference it Makes</h2>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {testimonials.map((testimonial) => (
                <blockquote key={testimonial.initials} className="relative flex min-h-[290px] flex-col rounded-[8px] border border-white/70 bg-white p-[30px] shadow-[0_12px_30px_rgba(30,46,40,0.04)] transition hover:-translate-y-0.5 hover:shadow-md">
                  <p className="max-w-[430px] font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[16px] font-medium italic leading-[1.45] text-[#1E2E28]">{testimonial.quote}</p>
                  <footer className="mt-auto flex items-center gap-3 pt-8">
                    <div className={clsx(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] text-[11px] font-semibold',
                      testimonial.initials === 'SK' && 'bg-[#F8EBCB] text-[#D69C35]',
                      testimonial.initials === 'TM' && 'bg-[#DCEFF7] text-[#4B9ABD]',
                      testimonial.initials === 'MR' && 'bg-[#F8DDE9] text-[#D46D9B]',
                    )}>{testimonial.initials}</div>
                    <cite className="not-italic text-[12px] leading-[1.35] text-[#1E2E28]">{testimonial.attribution}</cite>
                  </footer>
                  <Image src="/images/Heading 1 → Care, coordinated._Family, connected.svg" alt="" width={106} height={80} className="pointer-events-none absolute bottom-[10px] right-[10px] h-[80px] w-[106px]" />
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        <section id="waitlist" className="scroll-mt-24 bg-[radial-gradient(circle_at_78%_50%,rgba(225,240,228,0.48),transparent_42%)] py-16 sm:py-24">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
            <div className="rounded-[16px] border border-[#E6EDEB] bg-white p-6 shadow-[0_24px_60px_-12px_rgba(30,46,40,0.08)] sm:p-10 lg:p-[60px]">
              <p className="text-[12px] font-semibold uppercase tracking-[0.56px] text-[#108135]">Early access</p>
              <h2 className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] sm:text-[40px]">Join The <span className="text-[#108135]">Welluna</span> Waitlist</h2>
              <div className="mt-8 border-t border-[#E6EDEB] pt-8" />
              {waitlistSubmitted ? (
                <p className="mt-8 rounded-2xl bg-[#EBF4EE] p-5 text-[17px] leading-[1.75] text-[#315C42]" role="status">Thanks for joining the Welluna waitlist! We&apos;ll keep you updated on our progress and let you know as soon as early access is available.</p>
              ) : (
                <form data-waitlist-form="page" className="space-y-5" noValidate onSubmit={handleWaitlistSubmit}>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {[['firstName', 'First Name'], ['lastName', 'Last Name']].map(([name, label]) => (
                      <div key={name}><label htmlFor={name} className="text-[11px] font-semibold text-[#1E2E28]">{label}</label><input id={name} name={name} type="text" aria-invalid={Boolean(waitlistErrors[name])} aria-describedby={waitlistErrors[name] ? name + '-error' : undefined} className="mt-2 h-12 w-full rounded-[4px] border border-[#E6EDEB] bg-white px-4 text-[13px] text-[#1E2E28] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20" />{waitlistErrors[name] ? <p id={name + '-error'} className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors[name]}</p> : null}</div>
                    ))}
                  </div>
                  <div><label htmlFor="waitlist-email" className="text-[11px] font-semibold text-[#1E2E28]">Email Address</label><input id="waitlist-email" name="email" type="email" aria-invalid={Boolean(waitlistErrors.email)} aria-describedby={waitlistErrors.email ? 'email-error' : undefined} className="mt-2 h-12 w-full rounded-[4px] border border-[#E6EDEB] bg-white px-4 text-[13px] text-[#1E2E28] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20" />{waitlistErrors.email ? <p id="email-error" className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors.email}</p> : null}</div>
                  <div><label className="flex items-start gap-3 text-sm leading-6 text-[#5C6D5F]"><input name="consent" type="checkbox" className="mt-1 h-4 w-4 accent-[#3B6B4E]" aria-invalid={Boolean(waitlistErrors.consent)} /><span>I agree to receive product updates and announcements.</span></label>{waitlistErrors.consent ? <p className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors.consent}</p> : null}</div>
                  {waitlistErrors.turnstile ? <p className="text-sm text-[#a33d32]">{waitlistErrors.turnstile}</p> : null}{waitlistErrors.form ? <p className="text-sm text-[#a33d32]">{waitlistErrors.form}</p> : null}<Turnstile siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} onSuccess={setPageToken} onExpire={() => setPageToken(undefined)} onError={() => setPageToken(undefined)} /><button disabled={waitlistLoading} type="submit" className="inline-flex w-full items-center justify-center rounded-[4px] bg-[#108135] px-8 py-3.5 text-[14px] font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0D6D2D] sm:w-auto">{waitlistLoading ? "Joining..." : "Join the Waitlist"}</button>
                </form>
              )}
            </div>
          </div>
        </section>

        <section className="relative isolate overflow-hidden bg-[#108135] py-16 sm:py-20">
          <Image src="/images/cta-background-mark.png" alt="" width={640} height={420} priority unoptimized className="pointer-events-none absolute left-1/2 top-1/2 z-10 w-[280px] -translate-x-1/2 -translate-y-1/2 opacity-30 sm:w-[420px]" />
          <div className="relative z-20 mx-auto w-full max-w-[1280px] px-4 text-center sm:px-5 lg:px-6">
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

        <LandingFooter />
      </main>
    </div>
  );
}
