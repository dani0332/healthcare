'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { z } from 'zod';
import { QRCodeSVG } from 'qrcode.react';
import { getAuthErrorMessage } from '@/lib/auth';
import { consumeFlashMessage, flashKeys } from '@/lib/flash';
import { useMfaSetupMutation, useMfaVerifyMutation } from '@/store/api/authApi';
import { InputField } from './auth-fields';
import type { MfaSetupPanelProps, MfaVerifyFormValues } from '@/types/auth';
import { authRoutes } from '@/lib/routes';

const mfaVerifySchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'Enter the 6 digit code from your authenticator app.'),
});

export function MfaSetupPanel({ initialMessage }: MfaSetupPanelProps) {
  const [setupMfa, { isLoading: isSettingUp }] = useMfaSetupMutation();
  const [verifyMfa, { isLoading: isVerifying }] = useMfaVerifyMutation();
  const [setupData, setSetupData] = useState<{
    otpauthUrl?: string;
    backupCodes?: string[];
  } | null>(null);
  const [notice, setNotice] = useState<string | undefined>(initialMessage);

  const form = useForm<MfaVerifyFormValues>({
    resolver: zodResolver(mfaVerifySchema),
    mode: 'onTouched',
    defaultValues: {
      code: '',
    },
  });

  const { register, handleSubmit, formState, reset } = form;

  useEffect(() => {
    const nextMessage = initialMessage ?? consumeFlashMessage(flashKeys.mfaSetup);
    if (nextMessage) {
      setNotice(nextMessage);
      toast.info(nextMessage);
    }
  }, [initialMessage]);

  const backupCodes = useMemo(() => setupData?.backupCodes ?? [], [setupData]);

  const handleSetup = async () => {
    try {
      const response = await setupMfa().unwrap();
      setSetupData({
        otpauthUrl: response.otpauthUrl,
        backupCodes: response.backupCodes,
      });
      setNotice(response.message ?? 'MFA setup created. Add it to your authenticator app.');
      toast.success(response.message ?? 'MFA setup created.');
      reset({ code: '' });
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setNotice(message);
      toast.error(message);
    }
  };

  const onVerify = handleSubmit(async (values) => {
    try {
      const response = await verifyMfa(values).unwrap();
      setNotice(response.message ?? 'MFA enabled successfully.');
      toast.success(response.message ?? 'MFA enabled successfully.');
      setSetupData(null);
      reset({ code: '' });
    } catch (error) {
      const message = getAuthErrorMessage(error);
      setNotice(message);
      toast.error(message);
    }
  });

  return (
    <div className="max-h-[calc(100vh-4rem)] w-full max-w-md overflow-y-auto pr-1">
      <Link href="/" className="mb-8 inline-block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl tracking-[-0.02em] lg:hidden" aria-label="KinCare home">
        <span className="font-semibold text-[#7BAE8A]">Kin</span>
        <span className="font-normal text-[#1A2E22]">Care</span>
      </Link>

      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Security setup</p>
      <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
        Multi-factor authentication
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F]">
        Generate a TOTP secret, add it to your authenticator app, and confirm the 6-digit code to enable MFA.
      </p>

      {notice ? (
        <div className="mt-6 rounded-2xl border border-[#dbe7dd] bg-[#f4f8f5] px-4 py-3 text-sm leading-6 text-[#28503a]">
          {notice}
        </div>
      ) : null}

      <div className="mt-6 grid gap-4">
        <button
          type="button"
          onClick={handleSetup}
          disabled={isSettingUp || isVerifying}
          className="h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79] disabled:cursor-wait disabled:opacity-75"
        >
          {isSettingUp ? 'Preparing MFA...' : 'Generate MFA setup'}
        </button>

        {setupData ? (
          <div className="rounded-2xl border border-[#efe7de] bg-[#fbf8f4] p-4">
            <p className="text-sm font-semibold text-[#1A2E22]">Step 1. Add to authenticator</p>
            <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
              Scan the QR code with Google Authenticator or any TOTP app. If scanning fails, use the setup key below.
            </p>
            {setupData.otpauthUrl ? (
              <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl border border-[#e8e0d8] bg-white p-4">
                <div className="rounded-2xl border border-[#e8e0d8] bg-white p-3">
                  <QRCodeSVG value={setupData.otpauthUrl} size={220} includeMargin />
                </div>
                <div className="w-full rounded-2xl bg-[#f8faf6] px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4A7A5C]">Setup key</p>
                  <p className="mt-2 break-all font-mono text-xs leading-6 text-[#1A2E22]">{setupData.otpauthUrl}</p>
                </div>
              </div>
            ) : null}
            {backupCodes.length > 0 ? (
              <div className="mt-4">
                <p className="text-sm font-semibold text-[#1A2E22]">Backup codes</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {backupCodes.map((code) => (
                    <span key={code} className="rounded-2xl border border-[#e8e0d8] bg-white px-3 py-2 text-sm font-mono text-[#1A2E22]">
                      {code}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        <form className="space-y-4" onSubmit={onVerify} noValidate>
          <InputField<MfaVerifyFormValues>
            id="code"
            label="Verification code"
            type="text"
            autoComplete="one-time-code"
            placeholder="123456"
            error={formState.errors.code?.message as string | undefined}
            register={register}
          />

        <button
          type="submit"
          disabled={isVerifying || !setupData}
          className="h-12 w-full rounded-full border border-[#e6ddd3] bg-[#faf7f3] px-4 text-sm font-semibold text-[#1A2E22] transition hover:bg-[#f3ece3] disabled:cursor-not-allowed disabled:opacity-75"
        >
          {isVerifying ? 'Verifying...' : 'Verify and enable MFA'}
        </button>
      </form>
      </div>

      <p className="mt-5 text-center text-sm leading-6 text-[#5C6D5F]">
        Back to login?{' '}
        <Link href={authRoutes.userLogin} className="font-semibold text-[#4A7A5C] underline decoration-[#4A7A5C]/40 decoration-2 underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}
