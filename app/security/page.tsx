import Link from "next/link";

export default function SecurityPage() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-2xl">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] hover:underline underline-offset-2"
        >
          ← Back to home
        </Link>

        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          Security
        </h1>
        <p className="mt-2 text-sm text-[#8A9A8D]">Last updated: April 2026</p>

        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Our commitment to security
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare is built to protect sensitive health information. We apply
              security best practices at every layer — from the database to the
              browser — so you can focus on caring for the people you love.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Data encryption
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              All data is encrypted in transit using TLS 1.2 or higher. Data at
              rest is encrypted using AES-256. This applies to all profile
              information, medical records, and documents stored in KinCare.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Access controls
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Each care profile is owned by a single account and is never
              accessible to other users without explicit sharing. Row-level
              security policies in our database enforce that you can only read
              and write your own data.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Authentication
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare uses industry-standard authentication managed by Supabase
              Auth. Passwords are never stored in plain text. We support
              email/password login and encourage the use of strong, unique
              passwords.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Emergency QR cards
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Emergency QR card links are authenticated by profile ID. You
              control exactly which fields are visible to first responders using
              the visibility controls on the QR card page. No login is required
              to view the emergency card — this is intentional for first
              responder access.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Vulnerability disclosure
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              If you discover a security vulnerability in KinCare, please
              contact us at{" "}
              <a
                href="mailto:security@kincare.app"
                className="font-medium text-[#45785A] underline-offset-2 hover:underline"
              >
                security@kincare.app
              </a>
              . We take all reports seriously and will respond within 48 hours.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
