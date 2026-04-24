import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Accessibility Statement | KinCare",
};

function slugify(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const headingId = slugify(title);
  return (
    <section aria-labelledby={headingId} className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
      <h2 id={headingId} className="font-display text-2xl font-medium text-[#1A2E22]">
        {title}
      </h2>
      <div className="mt-4 space-y-3 text-[#5C6D5F]">{children}</div>
    </section>
  );
}

const accessibilityFeatures = [
  {
    icon: "⌨️",
    title: "Keyboard Navigation",
    description:
      "Core app flows are designed for full keyboard operation, including tab order and visible focus states.",
  },
  {
    icon: "🔊",
    title: "Screen Reader Compatibility",
    description:
      "We test with NVDA, JAWS, and VoiceOver to improve semantic structure, landmarks, and assistive announcements.",
  },
  {
    icon: "🖼️",
    title: "Alt Text for Images",
    description:
      "Meaningful visuals include descriptive text alternatives while decorative imagery is hidden from assistive technology.",
  },
  {
    icon: "🎨",
    title: "Color Contrast",
    description:
      "Our palette targets WCAG contrast guidance, generally 4.5:1 for body text and 3:1 for large text and key UI elements.",
  },
  {
    icon: "📱",
    title: "Responsive & Mobile Accessibility",
    description:
      "Layouts adapt across device sizes with touch-friendly controls, readable spacing, and scalable content.",
  },
  {
    icon: "🧾",
    title: "Forms & Error Handling",
    description:
      "Forms include labels, helpful instructions, and error messaging patterns intended to work well with assistive tools.",
  },
  {
    icon: "🎯",
    title: "Focus Management",
    description:
      "Dialogs and dynamic interfaces are built to keep focus predictable and prevent keyboard users from losing context.",
  },
  {
    icon: "🔤",
    title: "Readable Typography",
    description:
      "We use clear hierarchy, line length, and spacing choices to support readability for caregivers and older adults.",
  },
];

const legalLinks = [
  { label: "Privacy", href: "/privacy" },
  { label: "HIPAA", href: "/hipaa" },
  { label: "Terms", href: "/terms" },
  { label: "BAA", href: "/baa" },
  { label: "Security", href: "/security" },
  { label: "Accessibility", href: "/accessibility" },
];

export default function AccessibilityPage() {
  return (
    <div className="min-h-screen bg-[#F3EEE8] text-[#1A2E22]">
      <header className="sticky top-0 z-20 border-b border-[#E8E0D8] bg-[#F3EEE8]/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="font-display text-xl tracking-[-0.02em]">
            <span className="font-semibold text-[#7BAE8A]">Kin</span>
            <span className="font-normal text-[#1A2E22]">Care</span>
          </Link>
          <Link href="/login" className="text-sm font-semibold text-[#4A7A5C] hover:underline underline-offset-2">
            Sign in
          </Link>
        </div>
      </header>

      <main className="px-4 py-10 sm:px-6 sm:py-14">
        <div className="mx-auto max-w-5xl space-y-8">
          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <span className="inline-flex rounded-full bg-[#EBF4EE] px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#4A7A5C]">
              Legal
            </span>
            <h1 className="font-display mt-4 text-4xl font-medium tracking-[-0.02em] text-[#1A2E22]">
              Accessibility Statement
            </h1>
            <p className="mt-3 max-w-3xl text-lg text-[#5C6D5F]">
              Accessibility is core to the KinCare mission. We build for families coordinating care under pressure, and that means making the product usable for everyone.
            </p>
            <p className="mt-3 text-sm text-[#5C6D5F]">Last updated: April 24, 2026</p>
          </section>

          <Section title="Our Commitment to Accessibility">
            <p className="leading-relaxed">
              KinCare is committed to providing an experience that works for all users, including people with disabilities, older adults, and caregivers supporting loved ones.
            </p>
            <p className="leading-relaxed">
              We treat accessibility as a core quality requirement across design, engineering, and content so that essential caregiving tasks remain clear and actionable.
            </p>
          </Section>

          <Section title="Standards & Compliance">
            <p className="leading-relaxed">
              We strive to meet the Web Content Accessibility Guidelines (WCAG) 2.2 Level AA across our application and public pages.
            </p>
            <p className="leading-relaxed">
              Our accessibility approach also aligns with ADA-informed principles of equal access, reasonable usability, and continuous improvement.
            </p>
          </Section>

          <Section title="Accessibility Features">
            <div className="grid gap-4 sm:grid-cols-2">
              {accessibilityFeatures.map((feature) => (
                <article key={feature.title} className="rounded-2xl border border-[#E8E0D8] bg-white p-4">
                  <p className="text-2xl" aria-hidden="true">
                    {feature.icon}
                  </p>
                  <p className="mt-2 font-semibold text-[#1A2E22]">{feature.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">{feature.description}</p>
                </article>
              ))}
            </div>
          </Section>

          <Section title="Designed With Caregivers in Mind">
            <ul className="space-y-3">
              {[
                "Simplified navigation patterns reduce time-to-task in urgent care moments.",
                "Plain-language microcopy avoids jargon and supports clearer decisions.",
                "High-stakes experiences like QR emergency cards and health reports prioritize clarity and scannability.",
                "Consistent layouts and interaction patterns help reduce cognitive load over repeated daily use.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-3">
                  <span aria-hidden="true" className="mt-0.5 text-[#4A7A5C]">
                    ✓
                  </span>
                  <span className="leading-relaxed">{item}</span>
                </li>
              ))}
            </ul>
          </Section>

          <Section title="Ongoing Efforts">
            <p className="leading-relaxed">
              Accessibility work is continuous. We regularly evaluate interfaces, prioritize issues by user impact, and ship iterative improvements.
            </p>
            <ul className="list-inside list-disc space-y-1.5 text-sm">
              <li>Automated accessibility testing in CI for critical workflows and regressions.</li>
              <li>Structured audits of medication tracker and care circle screens.</li>
              <li>Improved focus handling for modals and other dynamic content.</li>
              <li>Broader assistive technology support across desktop and mobile contexts.</li>
            </ul>
          </Section>

          <Section title="Known Limitations">
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  title: "Health trend charts",
                  body: "Some visual chart patterns still need richer text equivalents and keyboard-first data summaries. We are adding expanded tabular alternatives.",
                },
                {
                  title: "Third-party components",
                  body: "A small set of external UI dependencies may not fully match our accessibility baseline in every state. We patch or replace these components as needed.",
                },
                {
                  title: "PDF health reports",
                  body: "Printed/PDF exports may not always preserve ideal tagging and reading order. We are improving document structure for assistive technology compatibility.",
                },
                {
                  title: "Older browsers",
                  body: "Legacy browsers may not support all accessibility enhancements. We prioritize modern browser support while maintaining functional fallbacks.",
                },
              ].map((item) => (
                <article key={item.title} className="rounded-2xl border border-[#F2A97E] bg-[#FFF7F2] p-4">
                  <p className="text-lg text-[#A65A2F]" aria-hidden="true">
                    ⚠️
                  </p>
                  <p className="mt-1 font-semibold text-[#1A2E22]">{item.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">{item.body}</p>
                </article>
              ))}
            </div>
          </Section>

          <Section title="Compatibility">
            <div className="grid gap-4 sm:grid-cols-2">
              <article className="rounded-2xl border border-[#E8E0D8] bg-white p-4">
                <p className="font-semibold text-[#1A2E22]">Supported Browsers</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">
                  Latest versions of Chrome, Firefox, Safari, and Edge.
                </p>
              </article>
              <article className="rounded-2xl border border-[#E8E0D8] bg-white p-4">
                <p className="font-semibold text-[#1A2E22]">Assistive Technologies</p>
                <p className="mt-1 text-sm text-[#5C6D5F]">
                  NVDA, JAWS, VoiceOver (macOS and iOS), TalkBack (Android), and Dragon NaturallySpeaking.
                </p>
              </article>
            </div>
          </Section>

          <Section title="Feedback & Reporting Issues">
            <p className="leading-relaxed">
              If you encounter an accessibility barrier, we want to hear from you. Your feedback helps us improve KinCare for all caregiving families.
            </p>
            <div className="rounded-xl border border-[#7BAE8A]/40 bg-[#EBF4EE] p-5">
              <p className="font-semibold text-[#4A7A5C]">Contact: <a className="underline-offset-2 hover:underline" href="mailto:support@kincare.com">support@kincare.com</a></p>
              <p className="mt-1 text-sm text-[#4A7A5C]">Subject line: Accessibility Feedback</p>
              <ul className="mt-3 list-inside list-disc space-y-1 text-sm text-[#4A7A5C]">
                <li>The page or feature where the issue occurred.</li>
                <li>What assistive technology or device you were using.</li>
                <li>What happened and what outcome you expected.</li>
              </ul>
              <p className="mt-3 text-sm text-[#4A7A5C]">
                Response SLA: initial response within 3 business days; target resolution or detailed update within 10 business days. For urgent care-impacting issues, include “Urgent accessibility issue” in your subject line.
              </p>
            </div>
          </Section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <p className="leading-relaxed text-[#5C6D5F]">
              Accessibility matters because caregiving is human work that often happens under stress. KinCare is built so every family can act with confidence, regardless of ability or device.
            </p>
            <p className="mt-3 text-sm text-[#5C6D5F]">KinCare is a product of Helm Select Inc.</p>
          </section>
        </div>
      </main>

      <footer className="border-t border-[#E8E0D8] bg-white">
        <div className="mx-auto flex max-w-5xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p className="text-sm text-[#5C6D5F]">© {new Date().getFullYear()} KinCare. All rights reserved.</p>
          <nav aria-label="Legal links" className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {legalLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={link.href === "/accessibility" ? "page" : undefined}
                className="text-[#4A7A5C] underline-offset-2 hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}
