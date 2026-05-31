import Link from 'next/link';
import { DM_Sans, Lora } from 'next/font/google';
import clsx from 'clsx';
import type { AuthShellProps } from '@/types/auth';

const lora = Lora({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-lora',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '700'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const copy = {
  signup: {
    eyebrow: 'New account',
    title: ['Nothing falls through', 'the cracks.'],
    description:
      'Keep medications, appointments, and family care details in one secure place.',
    points: [
      'Free to get started. No credit card required.',
      'Built for secure, healthcare-friendly coordination.',
      'Keep the whole care circle aligned from day one.',
    ],
    badge: 'Healthcare-grade security',
    tags: [
      { label: 'Diabetes', className: 'bg-[#FDF0E8] text-[#8b4a24]' },
      { label: 'Hypertension', className: 'bg-[#EBF4EE] text-[#2d5c3d]' },
      { label: 'Glaucoma', className: 'bg-[#efe9f8] text-[#6e5f91]' },
    ],
    cardName: 'Eleanor Patterson',
    cardInitials: 'EP',
    cardFooter: '5 members in care circle',
  },
  login: {
    eyebrow: 'Welcome back',
    title: ['Welcome back.', 'Your circle is waiting.'],
    description: 'Everything about their care, right where you left it.',
    points: [
      'Medications and refill reminders in one place.',
      'Appointments for the whole circle.',
      'Secure, HIPAA-compliant vault.',
    ],
    badge: 'HIPAA secure and encrypted',
  },
  forgot: {
    eyebrow: 'Account recovery',
    title: ['Recover access', 'without friction.'],
    description: 'We will help you restore access to your account with a secure reset flow.',
    points: [
      'Reset instructions are delivered securely by email.',
      'Session cookies remain server-managed and never touch local storage.',
      'Your care data stays protected during recovery.',
    ],
    badge: 'Secure recovery flow',
  },
  reset: {
    eyebrow: 'Password reset',
    title: ['Set a new', 'secure password.'],
    description: 'Choose a new password and return to your account with confidence.',
    points: [
      'Reset links are token-based and time limited.',
      'All session tokens stay inside HTTP-only cookies.',
      'New credentials are validated before submission.',
    ],
    badge: 'Token protected',
  },
  mfa: {
    eyebrow: 'Multi-factor auth',
    title: ['Lock the account', 'down further.'],
    description: 'Set up a time-based code so your account stays protected even if the password is exposed.',
    points: [
      'Use any authenticator app that supports TOTP.',
      'Backup codes stay available until you confirm setup.',
      'MFA can be enabled after a successful login.',
    ],
    badge: 'Second-factor ready',
  },
  verify: {
    eyebrow: 'Email verification',
    title: ['Verify your', 'email address.'],
    description: 'Enter the 6-digit code we sent to your inbox to activate your account.',
    points: [
      'Verification codes are time-limited.',
      'Passwords are never placed in the URL.',
      'You will be redirected once verification is complete.',
    ],
    badge: 'Code protected',
  },
  admin: {
    eyebrow: 'Admin access',
    title: ['Controlled access', 'for administrators.'],
    description:
      'Use the admin portal to manage users, review activity, and keep the system safe.',
    points: [
      'Administrative access is restricted to approved accounts.',
      'Login is validated against the backend isAdmin flag.',
      'Non-admin sessions are cleared immediately after sign-in.',
    ],
    badge: 'Role protected',
  },
} as const;

export function AuthShell({ variant, children }: AuthShellProps) {
  const content = copy[variant];

  return (
    <main className={clsx(lora.variable, dmSans.variable, 'min-h-screen bg-[#f3eee8] font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif] text-[#1a2e22]')}>
      <div className="mx-auto grid min-h-screen max-w-none lg:grid-cols-[55fr_45fr]">
        <section className="relative hidden overflow-hidden border-r border-[#e8e0d8] bg-[#f3eee8] px-10 py-12 lg:block xl:px-14">
          <div className="pointer-events-none absolute -right-24 top-14 h-72 w-72 rounded-full bg-[#ece4db]" aria-hidden />

          <div className="relative z-10 flex h-full flex-col">
            <Link href="/" className="w-fit font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em]">
              <span className="font-semibold text-[#7BAE8A]">Kin</span>
              <span className="font-normal text-[#1A2E22]">Care</span>
            </Link>

            <div className="mt-20 max-w-xl">
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">{content.eyebrow}</p>
              <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-5xl font-medium leading-[1.08] tracking-[-0.03em] text-[#1A2E22]">
                {content.title.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </h1>
              <p className="mt-5 max-w-xl text-lg leading-relaxed text-[#5C6D5F]">{content.description}</p>

              <ul className="mt-10 space-y-4 text-[17px] text-[#1A2E22]">
                {content.points.map((point) => (
                  <li key={point} className="flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#7BAE8A] shadow-[0_0_0_5px_rgba(123,174,138,0.12)]" aria-hidden />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              {variant === 'signup' ? (
                <div className="mt-10 max-w-sm rounded-2xl border border-[#e8e0d8] bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
                      {copy.signup.cardInitials}
                    </div>
                    <p className="font-medium text-[#1A2E22]">{copy.signup.cardName}</p>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {copy.signup.tags.map((tag) => (
                      <span key={tag.label} className={clsx('rounded-full px-2 py-0.5 text-[11px]', tag.className)}>
                        {tag.label}
                      </span>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-[#5C6D5F]">{copy.signup.cardFooter}</p>
                </div>
              ) : null}
            </div>

            <p className="mt-auto inline-flex w-fit items-center gap-2 rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-3 py-1.5 text-xs font-medium text-[#4A7A5C]">
              <span className="h-2 w-2 rounded-full bg-[#7BAE8A]" aria-hidden />
              {content.badge}
            </p>
          </div>
        </section>

        <section
          className={clsx(
            'flex min-h-screen justify-center bg-white px-6 py-10 sm:px-8',
            variant === 'mfa' ? 'items-start overflow-hidden lg:py-8' : 'items-center',
          )}
        >
          <div className="w-full max-w-md">{children}</div>
        </section>
      </div>
    </main>
  );
}
