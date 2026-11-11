import clsx from 'clsx';
import Image from 'next/image';
import type { AuthShellProps } from '@/types/auth';
import { BrandLogo } from '@/components/layout/brand-logo';
import { MaskedVerificationEmail } from './masked-email';

/** Kept in step with EMAIL_CODE_TTL_MINUTES in the backend's auth service. */
const EMAIL_CODE_TTL_MINUTES = 15;

/**
 * How long a password reset link lasts, in words.
 *
 * `buildSecurityToken` in the backend's auth service mints a PASSWORD_RESET token with one
 * hour on it. The reset screen promises this to the reader, so the two have to move together.
 */
const PASSWORD_RESET_TTL_LABEL = '1 hour';

const copy = {
  signup: {
    eyebrow: 'Create your account',
    title: ['Nothing falls through', 'the cracks.'],
    description:
      'Keep medications, appointments, and family care details together in one secure place, and keep everyone who helps on the same page.',
    points: [
      // "No credit card required" is gone on purpose: a card is required at the end of the
      // fourteen days, and promising otherwise on the signup screen is the kind of thing a
      // reader remembers when the trial runs out.
      'Start with a 14-day free trial.',
      'Track medications, appointments, symptoms, bills, and more for the people you care for.',
      'Invite your Care Circle and choose exactly what each person can see.',
    ],
    badge: "Your family's information stays private.",
  },
  login: {
    eyebrow: '',
    title: ['Welcome back.', 'Your circle is waiting.'],
    description: 'Everything about their care, right where you left it.',
    points: [
      'Medication and refill reminders in one place',
      'Appointments for the whole Care Circle',
      'Private and secure, with you in control of who sees what',
    ],
    // "HIPAA-aligned and encrypted" is a claim about compliance that the Terms explicitly
    // disclaim: Welluna is not a covered entity. This says what the reader actually cares
    // about and what the product can stand behind.
    badge: "Your family's information stays private.",
  },
  forgot: {
    eyebrow: 'Password help',
    // One entry, so the sentence wraps where the width puts it rather than where a
    // two-span split forced it.
    title: ["Let's get you back in."],
    description: "Enter the email you use for Welluna and we'll send you a link to choose a new password.",
    points: [
      'The email usually arrives within a few minutes.',
      "Can't find it? Check your spam or junk folder.",
      // The real figure, read off buildSecurityToken: a password reset token is minted
      // with an hour on it. If that changes, change this line with it.
      `Your reset link expires in ${PASSWORD_RESET_TTL_LABEL} and can only be used once.`,
      "Your family's information stays private while you reset your password.",
    ],
    badge: 'Secure recovery flow',
  },
  reset: {
    eyebrow: 'Password reset',
    title: ['Set a new', 'secure password.'],
    description: 'Choose a new password and return to your account with confidence.',
    points: [
      'Your password reset link is secure and expires automatically.',
      'Your account and personal information remain protected.',
      'Create a strong new password to keep your account safe.',
    ],
    badge: null,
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
    eyebrow: 'Sign-in verification',
    // One line, as the mockup has it: the two-span form forced a break mid-sentence.
    title: ['Check your email.'],
    // The address is masked and comes from sessionStorage, so this is a client island.
    description: <MaskedVerificationEmail />,
    points: [
      `Your code expires in ${EMAIL_CODE_TTL_MINUTES} minutes.`,
      "Can't find it? Check your spam or junk folder.",
      'Never share this code with anyone, including Welluna staff.',
    ],
    // No badge here. "Code protected" told the reader nothing they needed on the one screen
    // where the only task is to type a code from their inbox.
    badge: null,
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
};

export function AuthShell({ variant, children }: AuthShellProps) {
  const content = copy[variant];
  const isLogin = variant === 'login';
  const isSignup = variant === 'signup';
  const isForgot = variant === 'forgot';
  const isReset = variant === 'reset';
  const isVerify = variant === 'verify';
  const isSplitAuth = isLogin || isSignup || isForgot || isReset || isVerify;

  return (
    <main className={clsx('min-h-screen bg-[#E1F0E4] font-body text-[#1E2E28]')}>
      <div className={clsx('mx-auto grid min-h-screen max-w-none', isSplitAuth ? 'lg:grid-cols-2 lg:min-h-[1080px]' : 'lg:grid-cols-[55fr_45fr]')}>
        <section className={clsx('relative hidden overflow-hidden border-r border-[#CDE5D3] bg-[#E1F0E4] px-10 py-12 lg:block xl:px-14', isSplitAuth && 'lg:px-[144px] lg:py-[60px] xl:px-[144px]')}>

          <div className="relative z-10 flex h-full flex-col">
            <BrandLogo className="w-fit" ariaLabel="Welluna home" priority imageClassName="w-[176px]" />

            <div className={clsx('mt-20 max-w-xl', isSplitAuth && 'mt-[102px] max-w-[672px]')}>
              {content.eyebrow ? <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[#315C42]">{content.eyebrow}</p> : null}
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

            </div>

            {isSplitAuth ? <Image src="/images/cta-background-mark.png?v=2" alt="" width={394} height={362} className="pointer-events-none absolute bottom-[72px] left-1/2 w-[300px] -translate-x-1/2 opacity-[0.05] sm:w-[360px]" aria-hidden /> : null}

            {content.badge ? (
              <p className="mt-auto inline-flex w-fit items-center gap-2 rounded-full border border-[#3B6B4E]/30 bg-[#EBF4EE] px-3 py-1.5 text-xs font-medium text-[#315C42]">
                <span className="h-2 w-2 rounded-full bg-[#3B6B4E]" aria-hidden />
                {content.badge}
              </p>
            ) : null}
          </div>
        </section>

        <section
          className={clsx(
            'flex min-h-screen justify-center bg-white px-6 py-10 sm:px-8',
            isLogin && 'items-start bg-white px-6 pt-10 sm:px-8 sm:pt-16 lg:px-[144px] lg:pt-[290px]',
            isSignup && 'items-start bg-white px-6 pt-[166px] sm:px-8 lg:px-[144px] lg:pt-[166px]',
            isForgot && 'items-start bg-white px-6 pt-[166px] sm:px-8 lg:px-[144px] lg:pt-[290px]',
            isReset && 'items-start bg-white px-6 pt-10 sm:px-8 sm:pt-16 lg:px-[144px] lg:pt-[290px]',
            isVerify && 'items-start bg-white px-6 pt-10 sm:px-8 sm:pt-16 lg:px-[144px] lg:pt-[166px]',
            variant === 'mfa' ? 'items-start overflow-hidden lg:py-8' : 'items-center',
          )}
        >
          <div className={clsx('w-full', isSplitAuth ? 'max-w-[672px]' : 'max-w-md')}>{children}</div>
        </section>
      </div>
    </main>
  );
}
