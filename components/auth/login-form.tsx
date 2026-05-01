"use client";

import Link from "next/link";
import { useState } from "react";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  error?: string;
  timedOut?: boolean;
  nextPath?: string;
};

function EyeIcon({ open }: { open: boolean }) {
  if (open) {
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
    );
  }
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M3 3l18 18" />
      <path d="M10.6 10.6A3 3 0 0012 15a3 3 0 002.4-4.8" />
      <path d="M9.9 5.1A10.8 10.8 0 0112 5c6.5 0 10 7 10 7a17.5 17.5 0 01-3.1 4.1" />
      <path d="M6.5 6.5C4.5 8 3.1 10.4 2 12c0 0 3.5 7 10 7 1.7 0 3.1-.4 4.4-1.1" />
    </svg>
  );
}

export function LoginForm({ action, error, timedOut, nextPath }: Props) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <>
      {(error || timedOut) && (
        <div
          className={`mb-5 rounded-2xl border px-4 py-3 text-sm ${
            timedOut
              ? "border-[#F2A97E]/45 bg-[#FDF0E8] text-[#8b4a24]"
              : "border-[#c45c4a]/25 bg-[#fdf4f2] text-[#7a3d32]"
          }`}
        >
          {timedOut ? "Session ended after 15 minutes of inactivity." : error}
        </div>
      )}

      <form action={action} className="space-y-4">
        {nextPath ? <input type="hidden" name="next" value={nextPath} readOnly /> : null}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1A2E22]" htmlFor="email">
            Email
          </label>
          <input
            required
            id="email"
            name="email"
            type="email"
            className="h-12 w-full rounded-xl border border-[#d8d1c9] bg-white px-3.5 text-sm text-[#1A2E22] outline-none transition-all duration-200 placeholder:text-[#8A9A8D] focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/30"
            autoComplete="email"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1A2E22]" htmlFor="password">
            Password
          </label>
          <div className="relative">
            <input
              required
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              className="h-12 w-full rounded-xl border border-[#d8d1c9] bg-white px-3.5 pr-11 text-sm text-[#1A2E22] outline-none transition-all duration-200 placeholder:text-[#8A9A8D] focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/30"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#8A9A8D] transition-all duration-200 hover:bg-[#EBF4EE] hover:text-[#4A7A5C]"
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              <EyeIcon open={showPassword} />
            </button>
          </div>
        </div>
        <div className="flex justify-end">
          <a
            href="/forgot-password"
            className="text-xs text-[#5C6D5F] hover:text-[#1A2E22] underline underline-offset-2"
          >
            Forgot password?
          </a>
        </div>

        <button
          type="submit"
          className="h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
        >
          Log in
        </button>
      </form>

      <p className="mt-5 text-center text-xs leading-relaxed text-[#8A9A8D]">
        By continuing you agree to our{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </>
  );
}
