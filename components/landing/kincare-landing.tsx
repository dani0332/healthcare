import Link from "next/link";
import { LandingNav } from "./landing-nav";

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M20 6L9 17l-5-5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function FeatureIcon({ color }: { color: string }) {
  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" />
      </svg>
    </div>
  );
}

const features = [
  {
    title: "Medication Tracker",
    color: "var(--peach)",
    body:
      "Track every prescription with photos, dosage schedules, and refill reminders. Never miss a medication again.",
  },
  {
    title: "Emergency QR Card",
    color: "var(--green)",
    body:
      "A scannable card first responders can read in seconds — no app needed. Always up to date.",
  },
  {
    title: "Care Circle",
    color: "#89B8D4",
    body:
      "Invite family, aides, and doctors with role-based access. Everyone sees exactly what they need.",
  },
  {
    title: "Appointments",
    color: "#A89CC8",
    body:
      "Shared calendar with reminders for the whole care circle. Never miss an important visit.",
  },
  {
    title: "Document Vault",
    color: "#E8B86D",
    body:
      "Secure storage for insurance cards, prescriptions, and legal documents. Always accessible, always protected.",
  },
  {
    title: "AI Care Assistant",
    color: "#5DCAA5",
    body:
      "Ask questions about medications, care guidance, and more. Powered by Claude AI, context-aware.",
  },
] as const;

const steps = [
  {
    n: "01",
    title: "Create a care profile",
    desc: "Add your loved one's medical history, conditions, and emergency contacts in under 5 minutes.",
  },
  {
    n: "02",
    title: "Invite your circle",
    desc: "Add family members, caregivers, and doctors — each with the right level of access.",
  },
  {
    n: "03",
    title: "Stay coordinated",
    desc: "Share notes, track medications, manage appointments, and always have the right information ready.",
  },
] as const;

const testimonials = [
  {
    quote:
      "For the first time, all three of us siblings are actually on the same page about Mom's care. No more 'I didn't know about that appointment' phone calls.",
    attribution: "Sarah K., managing care for her mother, 71",
    initials: "SK",
    avatarClass: "bg-[#EBF4EE] text-[#4A7A5C]",
    roleTag: "Long-distance caregiver",
    roleTagClass: "bg-[#EBF4EE] text-[#4A7A5C]",
  },
  {
    quote:
      "When the paramedics arrived, they scanned the QR card and immediately knew Dad's medications and allergies. That card is printed and on the fridge now.",
    attribution: "Thomas M., son and primary caregiver",
    initials: "TM",
    avatarClass: "bg-[#FDF3EC] text-[#C47A3A]",
    roleTag: "Emergency preparedness",
    roleTagClass: "bg-[#FDF3EC] text-[#C47A3A]",
  },
  {
    quote:
      "I was drowning in sticky notes and missed appointments. Now I open KinCare and everything is just there. I actually feel calm about Mom's care now.",
    attribution: "Margaret R., primary caregiver for her mother",
    initials: "MR",
    avatarClass: "bg-[#F3EEE8] text-[#5C6D5F]",
    roleTag: "Solo caregiver",
    roleTagClass: "bg-[#F3EEE8] text-[#5C6D5F]",
  },
] as const;

type Props = {
  fontClassName: string;
};

export function KinCareLanding({ fontClassName }: Props) {
  return (
    <div className={`kin-landing kin-landing-fade min-h-screen bg-[var(--cream)] ${fontClassName}`}>
      <LandingNav />

      <main>
        {/* Hero */}
        <section
          id="top"
          className="relative overflow-hidden bg-[var(--cream)] scroll-mt-24 pb-16 pt-10 sm:pb-24 sm:pt-14"
        >
          <div
            className="pointer-events-none absolute -right-[28%] -top-[42%] h-[min(120vw,640px)] w-[min(120vw,640px)] rounded-[50%] bg-[var(--green-light)] sm:-right-[20%] sm:-top-[38%]"
            aria-hidden
          />

          <div className="relative mx-auto grid max-w-6xl gap-12 px-5 sm:px-6 lg:grid-cols-5 lg:gap-10 lg:px-8">
            <div className="flex flex-col justify-center lg:col-span-3">
              <p className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-[0.22em] text-[var(--green)]">
                <span
                  className="inline-flex h-2 w-2 rounded-full bg-[var(--green)] ring-4 ring-[var(--green-light)]"
                  aria-hidden
                />
                Trusted by families everywhere
              </p>

              <h1 className="font-display max-w-xl text-[40px] font-medium leading-[1.08] tracking-[-0.02em] text-[var(--text-primary)] lg:text-[64px]">
                Care, coordinated. Family, connected.
              </h1>

              <p className="mt-6 max-w-lg text-[20px] leading-[1.75] text-[var(--text-secondary)]">
                KinCare brings your whole family together to manage medications, appointments, and daily
                care — securely and beautifully.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                <Link
                  href="/welcome"
                  className="inline-flex items-center justify-center rounded-full bg-[var(--green)] px-8 py-3.5 text-base font-medium text-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--green-dark)]"
                >
                  Start for free
                </Link>
                <a
                  href="#how-it-works"
                  className="text-sm text-[#5C6D5F] hover:text-[#1A2E22] underline underline-offset-2 transition-colors"
                >
                  See how it works
                </a>
              </div>

              <div className="mt-10 flex flex-wrap gap-4 sm:gap-6">
                {[
                  "HIPAA Secure",
                  "Free forever",
                  "No credit card",
                ].map((label) => (
                  <span
                    key={label}
                    className="inline-flex items-center gap-2 rounded-full border border-[var(--cream-dark)] bg-[var(--white)]/80 px-3 py-1.5 text-sm text-[var(--text-secondary)] shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-[var(--green)]/30"
                  >
                    <CheckIcon className="text-[var(--green)]" />
                    {label}
                  </span>
                ))}
              </div>
            </div>

            <div className="relative mx-auto w-full max-w-md lg:col-span-2 lg:mx-0 lg:max-w-none lg:pt-6">
              <div className="relative rounded-2xl border border-[var(--cream-dark)] bg-[var(--white)] p-5 shadow-[0_24px_60px_-12px_rgba(26,46,34,0.12)] transition-all duration-200 hover:-translate-y-0.5 sm:p-6">
                <div className="flex items-start gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[var(--green-light)] text-sm font-semibold text-[var(--green-dark)]">
                    EP
                  </div>
                  <div>
                    <p className="font-display text-lg font-medium text-[var(--text-primary)]">
                      Eleanor Patterson, 82
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {["Diabetes", "Hypertension", "Glaucoma"].map((t) => (
                        <span
                          key={t}
                          className="rounded-full bg-[var(--peach-light)] px-2.5 py-0.5 text-xs font-medium text-[var(--text-secondary)]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-2">
                  {[
                    ["5", "Meds"],
                    ["2", "Appts"],
                    ["3", "Family"],
                  ].map(([n, l]) => (
                    <div
                      key={l}
                      className="rounded-xl border border-[var(--cream-dark)] bg-[var(--cream)]/60 px-2 py-3 text-center"
                    >
                      <p className="font-display text-lg font-semibold text-[var(--text-primary)]">{n}</p>
                      <p className="text-xs text-[var(--text-muted)]">{l}</p>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  className="mt-4 w-full rounded-xl bg-[var(--green)] py-2.5 text-sm font-semibold text-white transition-all duration-200 hover:bg-[var(--green-dark)]"
                >
                  QR Card
                </button>
              </div>

              <div className="absolute -bottom-2 left-0 z-10 max-w-[220px] rounded-xl border border-[var(--cream-dark)] bg-[var(--white)] p-3 shadow-lg transition-all duration-200 hover:-translate-y-0.5 sm:-left-4 sm:-bottom-4 sm:max-w-[240px] sm:p-4">
                <div className="border-l-4 border-[var(--green)] pl-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--green-dark)]">
                    Medication reminder
                  </p>
                  <p className="mt-1 text-sm text-[var(--text-primary)]">Metformin 500mg — 8:00 AM</p>
                </div>
              </div>

              <div className="absolute -right-1 top-2 z-10 max-w-[200px] rounded-xl border border-[var(--cream-dark)] bg-[var(--white)] p-3 shadow-md transition-all duration-200 hover:-translate-y-0.5 sm:-right-4 sm:top-0 sm:max-w-[220px]">
                <p className="text-xs font-semibold text-[var(--text-primary)]">Margaret added a note</p>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">2 min ago</p>
              </div>
            </div>
          </div>
        </section>

        {/* Social proof */}
        <section
          id="social-proof"
          className="scroll-mt-24 border-y border-[var(--cream-dark)] bg-[var(--white)] py-12 sm:py-14"
        >
          <div className="mx-auto max-w-6xl px-5 text-center sm:px-6">
            <p className="text-[17px] leading-[1.75] text-[var(--text-secondary)]">
              Trusted by caregiving families across the country
            </p>
            <div className="mt-10 grid grid-cols-2 gap-8 sm:grid-cols-3 lg:grid-cols-5 lg:gap-6">
              {[
                { big: "53M+", sub: "Caregivers in the US" },
                { big: "1 in 5", sub: "Adults provide eldercare" },
                { big: "HIPAA", sub: "Compliant & encrypted" },
                { big: "Free", sub: "For all families" },
                { big: "5★", sub: "From beta families" },
              ].map((s) => (
                <div key={s.sub} className="text-center">
                  <p className="font-display text-[28px] font-medium tracking-[-0.02em] text-[var(--green)] sm:text-[32px] lg:text-[36px]">
                    {s.big}
                  </p>
                  <p className="mt-1 text-sm leading-[1.75] text-[var(--text-secondary)]">{s.sub}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-24 bg-[var(--cream)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--green)]">
              Everything you need
            </p>
            <h2 className="font-display mt-3 max-w-3xl text-[28px] font-medium leading-tight tracking-[-0.02em] text-[var(--text-primary)] lg:text-[40px]">
              One place for everything about their care
            </h2>

            <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {features.map((f) => (
                <article
                  key={f.title}
                  className="rounded-2xl border border-[var(--cream-dark)] bg-[var(--white)] p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <FeatureIcon color={f.color} />
                  <h3 className="font-display mt-4 text-xl font-medium tracking-[-0.02em] text-[var(--text-primary)]">
                    {f.title}
                  </h3>
                  <p className="mt-3 text-[17px] leading-[1.75] text-[var(--text-secondary)]">{f.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="scroll-mt-24 bg-[var(--white)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--green)]">
              Simple to start
            </p>
            <h2 className="font-display mt-3 max-w-2xl text-[28px] font-medium leading-tight tracking-[-0.02em] text-[var(--text-primary)] lg:text-[40px]">
              Up and running in minutes
            </h2>

            <div className="mt-14 flex flex-col gap-12 md:mt-16 md:flex-row md:items-start">
              {steps.flatMap((s, i) => {
                const block = (
                  <div key={s.n} className="relative flex-1">
                    <span
                      className="font-display pointer-events-none absolute -left-1 -top-8 select-none text-[120px] font-medium leading-none text-[var(--green)]/[0.12] sm:text-[140px]"
                      aria-hidden
                    >
                      {s.n}
                    </span>
                    <div className="relative">
                      <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:text-2xl">
                        {s.title}
                      </h3>
                      <p className="mt-3 text-[17px] leading-[1.75] text-[var(--text-secondary)]">{s.desc}</p>
                    </div>
                  </div>
                );
                if (i === 0) return [block];
                return [
                  <div
                    key={`dash-${s.n}`}
                    className="hidden h-0 min-w-[2rem] flex-[0.4] self-center border-t-2 border-dashed border-[var(--green)] opacity-45 md:block"
                    aria-hidden
                  />,
                  block,
                ];
              })}
            </div>
          </div>
        </section>

        {/* Testimonials */}
        <section id="testimonials" className="scroll-mt-24 bg-[var(--green-light)] py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-5 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--green-dark)]">
              From caregiving families
            </p>
            <h2 className="font-display mt-3 max-w-2xl text-[28px] font-medium leading-tight tracking-[-0.02em] text-[var(--text-primary)] lg:text-[40px]">
              The difference it makes
            </h2>

            <div className="mt-12 grid gap-6 lg:grid-cols-3">
              {testimonials.map((t) => (
                <blockquote
                  key={t.initials}
                  className="relative overflow-hidden rounded-2xl border border-[var(--green)]/15 bg-[var(--white)] p-6 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md sm:p-8"
                >
                  <p className="relative z-[1] border-l-2 border-[#7BAE8A] pl-4 font-display text-lg italic leading-[1.75] text-[var(--text-primary)]">
                    {t.quote}
                  </p>
                  <footer className="relative z-[1] mt-6 flex items-center gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${t.avatarClass}`}>
                      {t.initials}
                    </div>
                    <div>
                      <cite className="not-italic text-sm font-semibold text-[var(--text-primary)]">
                        {t.attribution}
                      </cite>
                      <p className={`mt-2 inline-flex rounded-full px-2 py-0.5 text-xs ${t.roleTagClass}`}>
                        {t.roleTag}
                      </p>
                    </div>
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>

        {/* CTA */}
        <section id="cta" className="scroll-mt-24 bg-[var(--green)] py-16 sm:py-20">
          <div className="mx-auto max-w-3xl px-5 text-center sm:px-6">
            <h2 className="font-display text-[28px] font-medium leading-tight tracking-[-0.02em] text-white sm:text-[40px]">
              Your family deserves
              <br />a better way to care.
            </h2>
            <p className="mt-5 text-[17px] leading-[1.75] text-white/80">
              Free for families. Always. HIPAA-compliant. No credit card needed.
            </p>
            <Link
              href="/signup"
              className="mt-8 inline-flex items-center justify-center rounded-full bg-[var(--white)] px-10 py-4 text-base font-semibold text-[var(--green)] shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg"
            >
              Start for free today
            </Link>
            <p className="mt-5 text-sm text-white/70">Join thousands of caregiving families</p>
          </div>
        </section>

        {/* Footer */}
        <footer className="border-t border-white/10 bg-[var(--text-primary)] py-14 text-[var(--white)]">
          <div className="mx-auto grid max-w-6xl gap-10 px-5 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:gap-8">
            <div>
              <p className="font-display text-2xl tracking-[-0.02em]">
                <span className="font-semibold text-[var(--green)]">Kin</span>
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
                  ["Features", "#features"],
                  ["How it works", "#how-it-works"],
                  ["Pricing", "/pricing"],
                  ["Security", "/security"],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a
                      href={href}
                      className="text-white/70 transition-all duration-200 hover:text-white"
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/50">Company</p>
              <ul className="mt-4 space-y-2 text-sm">
                {["About", "Blog", "Careers", "Press", "Contact"].map((label) => (
                  <li key={label}>
                    <a href="#cta" className="text-white/70 transition-all duration-200 hover:text-white">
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
                  ["Privacy Policy", "/privacy"],
                  ["HIPAA Notice", "/hipaa"],
                  ["Terms of Use", "/terms"],
                  ["Business Associate Agreement", "/baa"],
                  ["Security", "/security"],
                  ["Accessibility", "/accessibility"],
                ].map(([label, href]) => (
                  <li key={label}>
                    <a href={href} className="text-white/70 transition-all duration-200 hover:text-white">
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
