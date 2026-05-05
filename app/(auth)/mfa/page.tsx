import { Suspense } from "react";
import { DM_Sans, Lora } from "next/font/google";
import { MfaSetup } from "@/components/auth/mfa-setup";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-lora",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

type Props = {
  searchParams: Promise<{ from?: string }>;
};

export default async function MfaPage({ searchParams }: Props) {
  const { from } = await searchParams;
  const returnTo = from === "settings" ? "/settings" : undefined;

  return (
    <div
      className={`kincare-protected min-h-screen bg-[#F3EEE8] px-4 flex items-center justify-center ${lora.variable} ${dmSans.variable} font-[family-name:var(--font-dm-sans),ui-sans-serif,system-ui,sans-serif]`}
    >
      <div className="w-full max-w-md">
        <div className="w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <h1 className="font-display mb-2 text-2xl font-semibold text-[#1A2E22]">
            Two-factor authentication
          </h1>
          <p className="text-sm text-[#5C6D5F]">
            Add an extra layer of security to your account by requiring a verification code when you sign in.
          </p>
          <Suspense
            fallback={<div className="mt-6 h-24 animate-pulse rounded-xl bg-[#F3EEE8]" aria-hidden />}
          >
            <MfaSetup returnTo={returnTo} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
