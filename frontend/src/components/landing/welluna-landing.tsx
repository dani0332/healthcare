"use client";

import { FormEvent, useState } from 'react';
import { Turnstile } from '@marsidev/react-turnstile';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import Image from 'next/image';
import { motion } from 'motion/react';
import { useCustomerAccess } from '@/providers/customer-access-provider';
import { LandingNav } from './landing-nav';
import { LandingFooter } from './landing-footer';
import { FamiliarSection } from './familiar-section';
import { CareModesSection } from './care-modes-section';
import { SecuritySection } from './security-section';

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
  const t = useTranslations();
  const { registrationEnabled, waitlistEnabled } = useCustomerAccess();
  const [waitlistSubmitted, setWaitlistSubmitted] = useState(false);
  const [waitlistErrors, setWaitlistErrors] = useState<Record<string, string>>({});
  const [pageToken, setPageToken] = useState<string>();
  const [waitlistLoading, setWaitlistLoading] = useState(false);

  // Inlined at build time from NEXT_PUBLIC_TURNSTILE_SITE_KEY. When the build had no key the
  // widget renders nothing, no token is ever issued, and submitting used to fail with
  // "complete the security check" next to a form that had no security check on it. The
  // captcha is never skipped to work around that — the API refuses an unverified submission
  // regardless — so the honest thing is to say the form is unavailable and why.
  const captchaSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? '';

  async function handleWaitlistSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const token = pageToken;
    const firstName = String(form.get('firstName') ?? '').trim();
    const lastName = String(form.get('lastName') ?? '').trim();
    const email = String(form.get('email') ?? '').trim();
    const consent = form.get('consent') === 'on';
    const errors: Record<string, string> = {};
    if (!firstName) errors.firstName = t('waitlist.errors.firstName');
    if (!lastName) errors.lastName = t('waitlist.errors.lastName');
    if (!email) errors.email = t('waitlist.errors.email');
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = t('waitlist.errors.emailInvalid');
    if (!consent) errors.consent = t('waitlist.errors.consent');
    if (!token) errors.turnstile = t('waitlist.errors.captcha');
    setWaitlistErrors(errors);
    if (Object.keys(errors).length) return;
    setWaitlistLoading(true);
    try { const response = await fetch('/api/v1/waitlist',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({firstName,lastName,email,consent,turnstileToken:token})}); const payload=await response.json().catch(()=>({})); if(!response.ok) throw new Error(typeof payload.message==='string'?payload.message:t('waitlist.errors.generic')); setWaitlistSubmitted(true); } catch(error){ setWaitlistErrors({form:error instanceof Error?error.message:t('waitlist.errors.generic')}); } finally { setWaitlistLoading(false); }
  }

  return (
    <div className={`${fontClassName} min-h-screen bg-white text-[#1E2E28]`}>
      <LandingNav />

      <main>
        <motion.section initial="hidden" animate="visible" variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }} className="relative min-h-[700px] overflow-hidden bg-[#E1F0E4] pt-10 sm:pt-14 lg:pt-20">
          <div className="relative mx-auto grid w-full max-w-[1280px] gap-12 px-4 sm:px-5 lg:grid-cols-12 lg:gap-12 lg:px-6">
            <motion.div variants={{ hidden: { opacity: 0, x: -28 }, visible: { opacity: 1, x: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.12 } } }} className="flex flex-col justify-center lg:col-span-5">
              <p className="mb-5 hidden flex-wrap items-center gap-2 text-sm font-semibold uppercase tracking-[0.16em] text-[#315C42]">
                <span className="inline-flex h-2 w-2 rounded-full bg-[#108135] ring-4 ring-[#CDE5D3]" aria-hidden />
                Trusted by caregiving families
              </p>

              <motion.h1 variants={{ hidden: { opacity: 0, y: 18 }, visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } } }} className="max-w-xl text-[40px] font-semibold leading-[1.1] tracking-[-1.4px] text-[#1E2E28] lg:text-[55px]">
                Care, coordinated.
                <br />
                Family, connected.
              </motion.h1>

              <motion.p variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } } }} className="mt-6 max-w-lg text-[18px] leading-[1.4] text-[#1E2E28] sm:text-[20px]">
                Welluna brings your whole family together to manage medications, appointments, and daily care
                securely and beautifully.
              </motion.p>

              <motion.div variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } }} className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                {/* Pricing first, then registration. A visitor who signs up without
                    choosing a plan lands in the app on Essential and has to go looking for
                    the trial they were offered. */}
                {registrationEnabled ? (
                  <Link href="/pricing" className="inline-flex items-center justify-center rounded-[8px] bg-[#108135] px-6 py-[18px] text-[16px] font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0D6D2D]">
                    {t('hero.getStartedFree')}
                  </Link>
                ) : null}
                {waitlistEnabled ? (
                  <a href="#waitlist" className="inline-flex items-center justify-center rounded-[8px] border-[1.4px] border-[#1E2E28] bg-transparent px-6 py-[18px] text-[16px] font-semibold text-[#1E2E28] shadow-sm transition hover:-translate-y-0.5">
                    {t('hero.joinWaitlist')}
                  </a>
                ) : null}
              </motion.div>
              <motion.a variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] } } }} href="#how-it-works" className="mt-4 inline-block text-sm text-[#5C6D5F] underline underline-offset-2 transition hover:text-[#1A2E22]">
                {t('hero.seeHowItWorks')}
              </motion.a>

              <div className="mt-10 hidden flex-wrap gap-3 sm:gap-4">
                {['HIPAA-aligned', 'Free forever', 'No credit card'].map((label) => (
                  <span key={label} className="inline-flex items-center gap-2 rounded-full border border-[#DDE7E1] bg-white/80 px-3 py-1.5 text-sm text-[#5C6D5F] shadow-sm backdrop-blur-sm">
                    <CheckIcon />
                    {label}
                  </span>
                ))}
              </div>
            </motion.div>

            <motion.div variants={{ hidden: { opacity: 0, x: 28, scale: 0.97 }, visible: { opacity: 1, x: 0, scale: 1, transition: { duration: 0.9, ease: [0.22, 1, 0.36, 1] } } }} className="relative mx-auto w-full lg:col-span-7 lg:mx-0">
              <div className="relative ml-auto w-full max-w-[1086px] overflow-hidden rounded-tl-[24px] lg:mr-[-320px] lg:w-[calc(100%+320px)]">
                <Image src="/images/Dashboard_temp.png?v=2" alt="Welluna care coordination dashboard" width={1086} height={923} priority className="block h-auto w-full" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[240px] bg-gradient-to-t from-[#E1F0E4] to-transparent" aria-hidden />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-[240px] bg-gradient-to-l from-[#E1F0E4] to-transparent" aria-hidden />
              </div>
            </motion.div>
          </div>
        </motion.section>

        <FamiliarSection />

        <motion.section id="features" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }} className="scroll-mt-24 bg-[#E1F0E4] py-16 sm:py-24">
          <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.1 } } }} className="mx-auto w-full max-w-[1280px] px-4 sm:px-5 lg:px-6">
            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6">
              <motion.div variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.65, ease: [0.22, 1, 0.36, 1] } } }} className="min-w-0 lg:h-[208px]">
                <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[#108135]">Everything You Need</p>
                <h2 className="mt-3 max-w-[408px] text-[28px] font-semibold leading-[1.4] tracking-[-0.8px] text-[#1E2E28] lg:text-[40px]">
                  <span className="block">One Place For</span>
                  <span className="block">Everything About</span>
                  <span className="block">Their Care</span>
                </h2>
              </motion.div>
              {features.map((feature) => (
                <motion.div key={feature.title} variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] } } }}>
                <article className="h-[265px] min-w-0 rounded-[20px] border border-[#E6EDEB] bg-white p-[30px] shadow-[0_12px_30px_rgba(30,46,40,0.04)] transition-all duration-300 ease-out hover:-translate-y-1 hover:border-[#9BC9A8] hover:bg-[#F5FBF6] hover:shadow-[0_14px_30px_rgba(30,90,50,0.12)]">
                  <Image src={feature.icon} alt="" width={50} height={50} className="h-[50px] w-[50px]" />
                  <h3 className="mt-[30px] text-[18px] font-semibold leading-[30px] tracking-[-0.2px] text-[#1E2E28]">
                    {feature.title}
                  </h3>
                  <p className="mt-[10px] text-[14px] leading-[1.4] text-[#5C6D5F]">{feature.body}</p>
                </article>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </motion.section>

        <CareModesSection />

        <motion.section id="how-it-works" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }} className="scroll-mt-24 bg-[radial-gradient(ellipse_75%_100%_at_0%_50%,rgba(225,240,228,0.48),rgba(255,255,255,0)_72%)] py-16 sm:py-24">
          <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-5 lg:px-6">
            <motion.p variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }} className="text-center text-[14px] font-normal uppercase tracking-[0.56px] text-[#108135]">Simple to start</motion.p>
            <motion.h2 variants={{ hidden: { opacity: 0, y: 16 }, visible: { opacity: 1, y: 0, transition: { duration: 0.55 } } }} className="mt-3 text-center text-[40px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28]">Up And Running In Minutes</motion.h2>

            <div className="relative mx-auto mt-16 grid min-h-[420px] grid-cols-1 items-center gap-8 lg:grid-cols-[1.6fr_0.5fr_1fr] lg:gap-6">
              <motion.div variants={{ hidden: {}, visible: {} }} className="relative flex h-[360px] items-center justify-center lg:justify-start lg:pl-[8%]">
                <motion.div variants={{ hidden: { opacity: 0, x: -18, scale: 0.92 }, visible: { opacity: 1, x: 0, scale: 1, transition: { delay: 0.05, duration: 0.45, ease: [0.22, 1, 0.36, 1] } } }} className="relative z-10 h-[200px] w-[200px]">
                  <Image src="/images/logo_icon.svg" alt="Care profile illustration" width={200} height={200} className="h-[200px] w-[200px]" />
                </motion.div>
                <motion.span variants={{ hidden: { opacity: 0, scale: 0.7 }, visible: { opacity: 1, scale: 1, transition: { delay: 0.32, duration: 0.15 } } }} aria-hidden className="pointer-events-none absolute left-[calc(8%+216px)] top-1/2 z-20 hidden h-3 w-3 -translate-y-1/2 rounded-full bg-[#DDEAE0] lg:block" />
                <motion.div variants={{ hidden: { opacity: 0, clipPath: 'inset(0 100% 0 0)' }, visible: { opacity: 1, clipPath: 'inset(0 0% 0 0)', transition: { delay: 0.4, duration: 0.38, ease: [0.22, 1, 0.36, 1] } } }} className="pointer-events-none absolute left-[calc(8%+222px)] top-[calc(50%-150px)] hidden h-[152px] w-[calc(90%-198px)] lg:block"><Image src="/images/how-it-works-connector-up.svg" alt="" width={414} height={205} className="h-full w-full" /></motion.div>
                <motion.div variants={{ hidden: { opacity: 0, clipPath: 'inset(0 100% 0 0)' }, visible: { opacity: 1, clipPath: 'inset(0 0% 0 0)', transition: { delay: 0.48, duration: 0.38, ease: [0.22, 1, 0.36, 1] } } }} className="pointer-events-none absolute left-[calc(8%+228px)] top-1/2 hidden h-[12px] w-[calc(92%-204px)] -translate-y-1/2 lg:block"><Image src="/images/how-it-works-connector-horizontal.svg" alt="" width={414} height={12} className="h-full w-full" /></motion.div>
                <motion.div variants={{ hidden: { opacity: 0, clipPath: 'inset(0 100% 0 0)' }, visible: { opacity: 1, clipPath: 'inset(0 0% 0 0)', transition: { delay: 0.56, duration: 0.38, ease: [0.22, 1, 0.36, 1] } } }} className="pointer-events-none absolute left-[calc(8%+228px)] top-[calc(50%-1px)] hidden h-[152px] w-[calc(92%-204px)] lg:block"><Image src="/images/how-it-works-connector-down.svg" alt="" width={414} height={186} className="h-full w-full" /></motion.div>
              </motion.div>
              <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.14 } } }} className="relative z-10 flex h-[380px] flex-col justify-between py-1 text-center">
                {steps.map((step, index) => <motion.span key={step.n} variants={{ hidden: { opacity: 0, scale: 0.8 }, visible: { opacity: 1, scale: 1, transition: { delay: 0.72 + index * 0.08, duration: 0.32 } } }} className="bg-gradient-to-b from-[rgba(16,129,53,0.08)] to-[rgba(16,129,53,0.02)] bg-clip-text text-[90px] font-bold leading-[0.8] tracking-[-5px] text-transparent" aria-hidden>{step.n}</motion.span>)}
              </motion.div>
              <motion.div variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.14 } } }} className="relative z-10 flex h-[380px] flex-col justify-between py-2">
                <motion.div variants={{ hidden: { opacity: 0, x: 10 }, visible: { opacity: 1, x: 0, transition: { delay: 0.98, duration: 0.32 } } }} className="pointer-events-none absolute left-[calc(100%-80px)] top-[106px] hidden lg:block"><Image src="/images/how-it-works-arrow.svg" alt="" width={80} height={80} className="h-[52px] w-[52px]" /></motion.div>
                <motion.div variants={{ hidden: { opacity: 0, x: 10 }, visible: { opacity: 1, x: 0, transition: { delay: 1.08, duration: 0.32 } } }} className="pointer-events-none absolute left-[calc(100%-80px)] top-[234px] hidden lg:block"><Image src="/images/how-it-works-arrow.svg" alt="" width={80} height={80} className="h-[52px] w-[52px]" /></motion.div>
                {steps.map((step, index) => (
                  <motion.div key={step.n} variants={{ hidden: { opacity: 0, x: 18 }, visible: { opacity: 1, x: 0, transition: { delay: 0.98 + index * 0.1, duration: 0.38 } } }} className="relative min-h-[92px]">
                    <h3 className="text-[20px] font-medium leading-[1.2] tracking-[-0.4px] text-[#1E2E28]">{step.title}</h3>
                    <p className="mt-3 max-w-[300px] text-[14px] leading-[1.4] text-[#1E2E28]">{step.desc}</p>
                  </motion.div>
                ))}
              </motion.div>
            </div>
          </div>
        </motion.section>


        {waitlistEnabled ? (
        <motion.section id="waitlist" initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.2 }} variants={{ hidden: {}, visible: { transition: { staggerChildren: 0.12 } } }} className="scroll-mt-24 bg-[#F7FBF8] py-16 sm:py-24">
          <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-5 lg:px-6">
            <motion.div variants={{ hidden: { opacity: 0, y: 24 }, visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] } } }} className="rounded-[16px] border border-[#E6EDEB] bg-white p-6 shadow-[0_24px_60px_-12px_rgba(30,46,40,0.08)] sm:p-10 lg:p-[60px]">
              <motion.p variants={{ hidden: { opacity: 0, y: 12 }, visible: { opacity: 1, y: 0 } }} className="text-[12px] font-semibold uppercase tracking-[0.56px] text-[#108135]">{t('waitlist.eyebrow')}</motion.p>
              <motion.h2 variants={{ hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0 } }} className="mt-3 text-[30px] font-semibold leading-[1.1] tracking-[-0.8px] text-[#1E2E28] sm:text-[40px]">Join The <span className="text-[#108135]">Welluna</span> Waitlist</motion.h2>
              <div className="mt-8 border-t border-[#E6EDEB] pt-8" />
              {waitlistSubmitted ? (
                <p className="mt-8 rounded-2xl bg-[#EBF4EE] p-5 text-[17px] leading-[1.75] text-[#315C42]" role="status">Thanks for joining the Welluna waitlist! We&apos;ll keep you updated on our progress and let you know as soon as early access is available.</p>
              ) : (
                <form data-waitlist-form="page" className="space-y-5" noValidate onSubmit={handleWaitlistSubmit}>
                  <div className="grid gap-5 sm:grid-cols-2">
                    {[['firstName', t('waitlist.firstName')], ['lastName', t('waitlist.lastName')]].map(([name, label]) => (
                      <div key={name}><label htmlFor={name} className="text-[11px] font-semibold text-[#1E2E28]">{label}</label><input id={name} name={name} type="text" aria-invalid={Boolean(waitlistErrors[name])} aria-describedby={waitlistErrors[name] ? name + '-error' : undefined} className="mt-2 h-12 w-full rounded-[4px] border border-[#E6EDEB] bg-white px-4 text-[13px] text-[#1E2E28] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20" />{waitlistErrors[name] ? <p id={name + '-error'} className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors[name]}</p> : null}</div>
                    ))}
                  </div>
                  <div><label htmlFor="waitlist-email" className="text-[11px] font-semibold text-[#1E2E28]">{t('waitlist.email')}</label><input id="waitlist-email" name="email" type="email" aria-invalid={Boolean(waitlistErrors.email)} aria-describedby={waitlistErrors.email ? 'email-error' : undefined} className="mt-2 h-12 w-full rounded-[4px] border border-[#E6EDEB] bg-white px-4 text-[13px] text-[#1E2E28] outline-none transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/20" />{waitlistErrors.email ? <p id="email-error" className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors.email}</p> : null}</div>
                  <div><label className="flex items-start gap-3 text-sm leading-6 text-[#5C6D5F]"><input name="consent" type="checkbox" className="mt-1 h-4 w-4 accent-[#3B6B4E]" aria-invalid={Boolean(waitlistErrors.consent)} /><span>{t('waitlist.consent')}</span></label>{waitlistErrors.consent ? <p className="mt-1.5 text-sm text-[#a33d32]">{waitlistErrors.consent}</p> : null}</div>
                  {waitlistErrors.turnstile ? <p className="text-sm text-[#a33d32]">{waitlistErrors.turnstile}</p> : null}{waitlistErrors.form ? <p className="text-sm text-[#a33d32]">{waitlistErrors.form}</p> : null}
                  {captchaSiteKey ? (
                    <Turnstile siteKey={captchaSiteKey} onSuccess={setPageToken} onExpire={() => setPageToken(undefined)} onError={() => setPageToken(undefined)} />
                  ) : (
                    <p className="rounded-[4px] border border-[#E8B86D]/50 bg-[#FEF7E8] px-4 py-3 text-sm text-[#9b6a18]" role="status">
                      The security check is not configured for this environment, so the waitlist form is unavailable here. Set
                      <code className="mx-1 font-mono text-xs">NEXT_PUBLIC_TURNSTILE_SITE_KEY</code>
                      and redeploy.
                    </p>
                  )}
                  <button disabled={waitlistLoading || !captchaSiteKey} type="submit" className="inline-flex w-full items-center justify-center rounded-[4px] bg-[#108135] px-8 py-3.5 text-[14px] font-semibold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-[#0D6D2D] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto">{waitlistLoading ? t('waitlist.submitting') : t('waitlist.submit')}</button>
                </form>
              )}
            </motion.div>
          </div>
        </motion.section>
        ) : null}

        <SecuritySection />

        <LandingFooter />
      </main>
    </div>
  );
}
