"use client";

import { FormEvent, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";

type EnrollData = {
  factorId: string;
  qrCode: string;
};

function decodeSvgData(svgData: string) {
  const prefix = "data:image/svg+xml;utf-8,";
  if (!svgData.startsWith(prefix)) return "";
  return decodeURIComponent(svgData.slice(prefix.length));
}

type Props = {
  returnTo?: string;
};

export function MfaSetup({ returnTo }: Props) {
  const [status, setStatus] = useState<string>("");
  const [enrollData, setEnrollData] = useState<EnrollData | null>(null);
  const [code, setCode] = useState("");

  const qrMarkup = useMemo(
    () => (enrollData ? decodeSvgData(enrollData.qrCode) : ""),
    [enrollData],
  );

  const startEnrollment = async () => {
    const supabase = createClient();
    setStatus("Generating your authenticator QR code...");

    const { data, error } = await supabase.auth.mfa.enroll({
      factorType: "totp",
      friendlyName: "KinCare Authenticator",
    });

    if (error || !data.totp?.qr_code) {
      setStatus("Could not start MFA enrollment. Please try again.");
      return;
    }

    setEnrollData({
      factorId: data.id,
      qrCode: data.totp.qr_code,
    });
    setStatus("Scan the QR code, then enter the 6-digit code from your app.");
  };

  const verifyEnrollment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!enrollData) return;

    const supabase = createClient();
    setStatus("Verifying MFA code...");

    const { data: challengeData, error: challengeError } =
      await supabase.auth.mfa.challenge({ factorId: enrollData.factorId });
    if (challengeError || !challengeData?.id) {
      setStatus("Could not create MFA challenge. Please retry.");
      return;
    }

    const { error: verifyError } = await supabase.auth.mfa.verify({
      factorId: enrollData.factorId,
      challengeId: challengeData.id,
      code: code.trim(),
    });

    if (verifyError) {
      setStatus("Code was invalid. Please try again.");
      return;
    }

    if (returnTo) {
      window.location.href = returnTo;
    } else {
      const { data: { user } } = await supabase.auth.getUser();
      const meta = user?.user_metadata ?? {};
      if (meta.onboarding_completed) {
        window.location.href = "/dashboard";
      } else {
        window.location.href = "/onboarding/concern";
      }
    }
  };

  return (
    <div className="mt-6">
      <p className="mb-4 text-sm text-[#1A2E22]">
        Multi-factor authentication is required before accessing protected care data.
      </p>

      {!enrollData && (
        <button
          type="button"
          onClick={startEnrollment}
          className="rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6a9d79]"
        >
          Set Up Authenticator App
        </button>
      )}

      {enrollData && (
        <form onSubmit={verifyEnrollment} className="mt-4 space-y-3">
          <div
            className="mx-auto max-w-[220px] rounded-lg border border-[#E8E0D8] bg-[#F9F6F2] p-2"
            dangerouslySetInnerHTML={{ __html: qrMarkup }}
          />

          <label className="block text-sm font-medium text-[#1A2E22]" htmlFor="totp">
            6-digit code
          </label>
          <input
            id="totp"
            name="totp"
            required
            value={code}
            onChange={(event) => setCode(event.target.value)}
            inputMode="numeric"
            pattern="[0-9]{6}"
            className="w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none transition-colors focus:border-[#7BAE8A]"
          />

          <button
            type="submit"
            className="w-full rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#6a9d79]"
          >
            Verify and Continue
          </button>
        </form>
      )}

      {status && <p className="mt-3 text-sm text-[#5C6D5F]">{status}</p>}
    </div>
  );
}
