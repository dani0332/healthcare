'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { adminRoutes } from '@/lib/routes';
import {
  useAdminBeginMfaEnrollmentMutation,
  useAdminChangePasswordMutation,
  useAdminConfirmMfaEnrollmentMutation,
  useAdminLoginMutation,
  useAdminVerifyLoginMfaMutation,
} from '@/store/api/adminAuthApi';

type Step = 'credentials' | 'mfa' | 'enroll' | 'backup-codes' | 'password';

const cardClass = 'w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-7 shadow-[0_18px_40px_rgba(26,46,34,0.08)]';
const labelClass = 'mb-2 block text-sm font-medium text-[#1E2E28]';
const inputClass =
  'h-12 w-full rounded-xl border border-[#d8d1c9] bg-white px-4 text-sm text-[#1A2E22] outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/15';
const primaryButtonClass =
  'h-12 w-full rounded-[8px] bg-[#108135] px-4 text-[16px] font-medium text-white transition-colors hover:bg-[#0D6D2D] disabled:cursor-wait disabled:opacity-75';

function Heading({ title, hint }: { title: string; hint: string }) {
  return (
    <div className="mb-6">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c45c4a]">Welluna Admin</p>
      <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
        {title}
      </h1>
      <p className="mt-1.5 text-sm text-[#5C6D5F]">{hint}</p>
    </div>
  );
}

export function AdminLoginClient({ nextPath }: { nextPath?: string }) {
  const router = useRouter();

  const [step, setStep] = useState<Step>('credentials');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [otpauthUrl, setOtpauthUrl] = useState('');
  const [mfaSecret, setMfaSecret] = useState('');
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [passwordChangePending, setPasswordChangePending] = useState(false);

  const [login, loginState] = useAdminLoginMutation();
  const [verifyMfa, verifyState] = useAdminVerifyLoginMfaMutation();
  const [beginEnrollment, enrollState] = useAdminBeginMfaEnrollmentMutation();
  const [confirmEnrollment, confirmState] = useAdminConfirmMfaEnrollmentMutation();
  const [changePassword, changePasswordState] = useAdminChangePasswordMutation();

  const destination = nextPath && nextPath.startsWith('/admin') ? nextPath : adminRoutes.dashboard;

  // Fetches the TOTP secret as soon as the enrolment step opens, so the QR code is on screen
  // before the admin reaches for their phone.
  useEffect(() => {
    if (step !== 'enroll' || otpauthUrl) {
      return;
    }

    void (async () => {
      try {
        const result = await beginEnrollment().unwrap();
        setOtpauthUrl(result.otpauthUrl ?? '');
        setMfaSecret(result.mfaSecret ?? '');
      } catch (enrollError) {
        setError(getApiErrorMessage(enrollError, 'Could not start two-factor setup.'));
      }
    })();
  }, [beginEnrollment, otpauthUrl, step]);

  const finish = (mustChangePassword: boolean | undefined) => {
    if (mustChangePassword) {
      setStep('password');
      return;
    }

    router.replace(destination);
  };

  const handleCredentials = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    try {
      const result = await login({ email, password }).unwrap();

      if (result.mfaChallengeRequired) {
        setStep('mfa');
        return;
      }

      if (result.mfaEnrollmentRequired) {
        setStep('enroll');
        return;
      }

      // The password typed here is also the "current password" if a change is required next.
      setCurrentPassword(password);
      finish(result.mustChangePassword);
    } catch (loginError) {
      setError(getApiErrorMessage(loginError, 'Could not sign in.'));
    }
  };

  const handleMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    try {
      const result = await verifyMfa({ code: code.trim() }).unwrap();
      setCurrentPassword(password);
      setCode('');
      finish(result.mustChangePassword);
    } catch (mfaError) {
      setError(getApiErrorMessage(mfaError, 'That code is not valid.'));
    }
  };

  const handleConfirmEnrollment = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    try {
      const result = await confirmEnrollment({ code: code.trim() }).unwrap();
      setCurrentPassword(password);
      setCode('');
      setBackupCodes(result.backupCodes ?? []);
      setPasswordChangePending(Boolean(result.mustChangePassword));
      setStep('backup-codes');
    } catch (confirmError) {
      setError(getApiErrorMessage(confirmError, 'That code is not valid.'));
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);

    if (newPassword !== confirmPassword) {
      setError('The two passwords do not match.');
      return;
    }

    try {
      await changePassword({ currentPassword, newPassword }).unwrap();
      toast.success('Password updated.');
      router.replace(destination);
    } catch (passwordError) {
      setError(getApiErrorMessage(passwordError, 'Could not update your password.'));
    }
  };

  const errorBanner = error ? (
    <div role="alert" className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
      {error}
    </div>
  ) : null;

  if (step === 'mfa') {
    return (
      <div className={cardClass}>
        <Heading title="Two-factor code" hint="Enter the 6-digit code from your authenticator app, or a backup code." />
        {errorBanner}
        <form onSubmit={handleMfa} className="space-y-4">
          <div>
            <label htmlFor="admin-mfa-code" className={labelClass}>
              Authentication code
            </label>
            <input
              id="admin-mfa-code"
              value={code}
              onChange={(event) => setCode(event.target.value)}
              autoComplete="one-time-code"
              inputMode="text"
              autoFocus
              placeholder="123456"
              className={`${inputClass} text-center font-mono text-lg tracking-[0.3em]`}
            />
          </div>
          <button type="submit" disabled={verifyState.isLoading || code.trim().length < 6} className={primaryButtonClass}>
            {verifyState.isLoading ? 'Verifying...' : 'Verify and sign in'}
          </button>
        </form>
      </div>
    );
  }

  if (step === 'enroll') {
    return (
      <div className={cardClass}>
        <Heading title="Set up two-factor" hint="Admin accounts require an authenticator app. Scan this once, then enter the code." />
        {errorBanner}

        {enrollState.isLoading || !otpauthUrl ? (
          <p className="py-8 text-center text-sm text-[#5C6D5F]">Preparing your setup code...</p>
        ) : (
          <>
            <div className="mb-4 flex justify-center rounded-xl border border-[#E8E0D8] bg-[#F6FAF7] p-5">
              <QRCodeSVG value={otpauthUrl} size={168} bgColor="#F6FAF7" fgColor="#1A2E22" />
            </div>
            <details className="mb-5">
              <summary className="cursor-pointer text-xs font-semibold text-[#315C42]">Can&apos;t scan? Enter the key manually</summary>
              <p className="mt-2 break-all rounded-lg bg-[#F3EEE8] px-3 py-2 font-mono text-xs text-[#1A2E22]">{mfaSecret}</p>
            </details>

            <form onSubmit={handleConfirmEnrollment} className="space-y-4">
              <div>
                <label htmlFor="admin-enroll-code" className={labelClass}>
                  Code from your app
                </label>
                <input
                  id="admin-enroll-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  autoComplete="one-time-code"
                  inputMode="numeric"
                  placeholder="123456"
                  className={`${inputClass} text-center font-mono text-lg tracking-[0.3em]`}
                />
              </div>
              <button type="submit" disabled={confirmState.isLoading || code.trim().length < 6} className={primaryButtonClass}>
                {confirmState.isLoading ? 'Confirming...' : 'Confirm and continue'}
              </button>
            </form>
          </>
        )}
      </div>
    );
  }

  if (step === 'backup-codes') {
    return (
      <div className={cardClass}>
        <Heading title="Save your backup codes" hint="Each code works once if you lose your authenticator. They are not shown again." />
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] p-4">
          {backupCodes.map((backupCode) => (
            <code key={backupCode} className="text-center font-mono text-sm text-[#1A2E22]">
              {backupCode}
            </code>
          ))}
        </div>
        <button
          type="button"
          onClick={() => {
            void navigator.clipboard?.writeText(backupCodes.join('\n')).then(
              () => toast.success('Backup codes copied.'),
              () => toast.error('Could not copy. Write them down instead.'),
            );
          }}
          className="mb-3 h-12 w-full rounded-[8px] border border-[#E6EDEB] bg-white px-4 text-[16px] font-medium text-[#315C42] transition hover:bg-[#F6FAF7] focus:outline-none focus:ring-2 focus:ring-[#108135]/15"
        >
          Copy codes
        </button>
        <button type="button" onClick={() => finish(passwordChangePending)} className={primaryButtonClass}>
          I have saved them, continue
        </button>
      </div>
    );
  }

  if (step === 'password') {
    return (
      <div className={cardClass}>
        <Heading title="Set a new password" hint="Your account was created with a temporary password. Choose your own to continue." />
        {errorBanner}
        <form onSubmit={handleChangePassword} className="space-y-4">
          {!currentPassword ? (
            <div>
              <label htmlFor="admin-current-password" className={labelClass}>
                Current password
              </label>
              <input
                id="admin-current-password"
                type="password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
                autoComplete="current-password"
                className={inputClass}
              />
            </div>
          ) : null}
          <div>
            <label htmlFor="admin-new-password" className={labelClass}>
              New password
            </label>
            <input
              id="admin-new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
              className={inputClass}
            />
            <p className="mt-1.5 text-xs text-[#8A9A8D]">
              At least 12 characters, with upper case, lower case, a number, and a symbol.
            </p>
          </div>
          <div>
            <label htmlFor="admin-confirm-password" className={labelClass}>
              Confirm new password
            </label>
            <input
              id="admin-confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
              className={inputClass}
            />
          </div>
          <button
            type="submit"
            disabled={changePasswordState.isLoading || newPassword.length < 12}
            className={primaryButtonClass}
          >
            {changePasswordState.isLoading ? 'Saving...' : 'Save and continue'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className={cardClass}>
      <Heading title="Admin sign in" hint="This portal is separate from your Welluna account." />
      {errorBanner}
      <form onSubmit={handleCredentials} className="space-y-4">
        <div>
          <label htmlFor="admin-email" className={labelClass}>
            Email
          </label>
          <input
            id="admin-email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="username"
            autoFocus
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="admin-password" className={labelClass}>
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            className={inputClass}
          />
        </div>
        <button type="submit" disabled={loginState.isLoading || !email || !password} className={primaryButtonClass}>
          {loginState.isLoading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>
      <p className="mt-5 text-center text-xs text-[#8A9A8D]">
        Locked out? Ask another Super Admin to reset your access.
      </p>
    </div>
  );
}
