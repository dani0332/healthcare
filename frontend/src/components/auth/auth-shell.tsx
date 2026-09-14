import clsx from 'clsx';
import type { AuthShellProps } from '@/types/auth';
import { BrandLogo } from '@/components/layout/brand-logo';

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
      'Secure, HIPAA-aligned vault.',
    ],
    badge: 'HIPAA-aligned and encrypted',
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
  const isLogin = variant === 'login';
  const isSignup = variant === 'signup';
  const isSplitAuth = isLogin || isSignup;

  return (
    <main className={clsx('min-h-screen bg-[#E1F0E4] font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif] text-[#1E2E28]')}>
      <div className={clsx('mx-auto grid min-h-screen max-w-none', isSplitAuth ? 'lg:grid-cols-2 lg:min-h-[1080px]' : 'lg:grid-cols-[55fr_45fr]')}>
        <section className={clsx('relative hidden overflow-hidden border-r border-[#CDE5D3] bg-[#E1F0E4] px-10 py-12 lg:block xl:px-14', isSplitAuth && 'lg:px-[144px] lg:py-[60px] xl:px-[144px]')}>

          <div className="relative z-10 flex h-full flex-col">
            <BrandLogo className="w-fit" ariaLabel="Welluna home" priority imageClassName="w-[176px]" />

            <div className={clsx('mt-20 max-w-xl', isLogin && 'mt-[102px] max-w-[672px]', isSignup && 'mt-[102px] max-w-[672px]')}>
              <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#315C42]">{content.eyebrow}</p>
              <h1 className="text-5xl font-semibold leading-[1.08] tracking-[-1px] text-[#1E2E28]">
                {content.title.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </h1>
              <p className={clsx('mt-5 max-w-xl text-lg leading-relaxed text-[#5C6D5F]', isLogin && 'mt-6 text-[20px] leading-[1.4]')}>{content.description}</p>

              <ul className={clsx('mt-10 space-y-4 text-[17px] text-[#1A2E22]', isLogin && 'mt-12 space-y-5 text-[18px]')}>
                {content.points.map((point) => (
                  <li key={point} className="flex items-center gap-3">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3B6B4E] shadow-[0_0_0_5px_rgba(123,174,138,0.12)]" aria-hidden />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              {variant === 'signup' ? (
                <div className="mt-10 max-w-sm rounded-2xl border border-[#e8e0d8] bg-white p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#315C42]">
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

            {isSplitAuth ? <div className="pointer-events-none absolute bottom-[134px] left-1/2 flex -translate-x-1/2 opacity-[0.05]" aria-hidden><span className="h-[300px] w-[300px] rounded-full border-[28px] border-[#3B6B4E]" /><span className="-ml-[90px] h-[300px] w-[300px] rounded-full border-[28px] border-[#3B6B4E]" /></div> : null}

            <p className="mt-auto inline-flex w-fit items-center gap-2 rounded-full border border-[#3B6B4E]/30 bg-[#EBF4EE] px-3 py-1.5 text-xs font-medium text-[#315C42]">
              <span className="h-2 w-2 rounded-full bg-[#3B6B4E]" aria-hidden />
              {content.badge}
            </p>
          </div>
        </section>

        <section
          className={clsx(
            'flex min-h-screen justify-center bg-white px-6 py-10 sm:px-8',
            isLogin && 'items-start bg-white px-6 pt-[290px] sm:px-8 lg:px-[144px] lg:pt-[290px]',
            isSignup && 'items-start bg-white px-6 pt-[166px] sm:px-8 lg:px-[144px] lg:pt-[166px]',
            variant === 'mfa' ? 'items-start overflow-hidden lg:py-8' : 'items-center',
          )}
        >
          <div className={clsx('w-full', isSplitAuth ? 'max-w-[672px]' : 'max-w-md')}>{children}</div>
        </section>
      </div>
    </main>
  );
}
