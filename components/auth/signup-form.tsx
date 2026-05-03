"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

type Props = {
  action: (formData: FormData) => void | Promise<void>;
  error?: string;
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

export function SignupForm({ action, error }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");

  const strength = useMemo(() => {
    if (password.length === 0) return { width: "0%", color: "bg-[#E8E0D8]", label: "Minimum 12 characters" };
    if (password.length < 8) return { width: "33%", color: "bg-[#c45c4a]", label: "Minimum 12 characters" };
    if (password.length < 12) return { width: "66%", color: "bg-[#E8B86D]", label: "Minimum 12 characters" };
    return { width: "100%", color: "bg-[#7BAE8A]", label: "Minimum 12 characters" };
  }, [password]);

  return (
    <>
      {error && (
        <div className="mb-5 rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
          {error}
        </div>
      )}

      <form action={action} className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-[#1A2E22]" htmlFor="full_name">
            Full name
          </label>
          <input
            required
            id="full_name"
            name="full_name"
            type="text"
            className="h-12 w-full rounded-xl border border-[#d8d1c9] bg-white px-3.5 text-sm text-[#1A2E22] outline-none transition-all duration-200 placeholder:text-[#8A9A8D] focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/30"
            autoComplete="name"
          />
        </div>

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
              minLength={12}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-12 w-full rounded-xl border border-[#d8d1c9] bg-white px-3.5 pr-11 text-sm text-[#1A2E22] outline-none transition-all duration-200 placeholder:text-[#8A9A8D] focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/30"
              autoComplete="new-password"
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
          <div className="mt-2 h-1.5 w-full rounded-full bg-[#E8E0D8]">
            <div
              className={`h-full rounded-full transition-all duration-200 ${strength.color}`}
              style={{ width: strength.width }}
            />
          </div>
          <p className="mt-1 text-xs text-[#8A9A8D]">{strength.label}</p>
        </div>

        <button
          type="submit"
          className="h-12 w-full rounded-full bg-[#7BAE8A] px-4 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
        >
          Save my care plan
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
