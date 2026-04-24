"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import useCookieConsent from "@/hooks/use-cookie-consent";

export default function CookieConsentBanner() {
  const { accept, decline, hasResponded } = useCookieConsent();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (hasResponded) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 left-5 z-50 max-w-sm transition-all duration-300"
    >
      <div
        role="dialog"
        aria-label="Cookie consent"
        className={`rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-lg transition-all duration-300 ${
          mounted ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
        }`}
      >
        <p className="text-xs font-medium text-[#4A7A5C]">Cookie Notice</p>
        <h2 className="font-display mt-1 text-sm font-semibold text-[#1A2E22]">
          We use cookies
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-[#5C6D5F]">
          KinCare uses essential cookies to keep you securely signed in. We don't use
          tracking or advertising cookies. You can decline non-essential cookies at any time.{" "}
          <Link href="/privacy" className="underline hover:text-[#1A2E22]">
            Learn more
          </Link>
        </p>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            aria-label="Decline non-essential cookies"
            onClick={decline}
            className="rounded-lg border border-[#E8E0D8] px-3 py-1.5 text-xs text-[#5C6D5F] transition-colors hover:border-[#5C6D5F]"
          >
            Decline
          </button>
          <button
            type="button"
            aria-label="Accept cookies"
            onClick={accept}
            className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-xs text-white transition-colors hover:bg-[#4A7A5C]"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  );
}
