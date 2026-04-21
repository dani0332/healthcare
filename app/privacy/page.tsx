import Link from "next/link";

export default function PrivacyPage() {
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
          Privacy Policy
        </h1>
        <p className="mt-2 text-sm text-[#8A9A8D]">Last updated: April 2026</p>

        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              What we collect
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare collects information you provide directly: your email
              address, account credentials, and the care profile data you enter
              (names, dates of birth, medical conditions, medications,
              allergies, emergency contacts, and related health information).
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              How we use your information
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              We use your information solely to provide and improve KinCare. We
              do not sell your personal information or care profile data to any
              third party. We do not use your health data for advertising
              purposes.
            </p>
            <ul className="mt-3 space-y-1.5 text-sm text-[#5C6D5F] list-disc list-inside">
              <li>Render care profiles and features within the app</li>
              <li>Generate emergency QR cards on your request</li>
              <li>Send account-related emails (password reset, etc.)</li>
              <li>Diagnose bugs and improve performance</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Data sharing
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              We share data only with infrastructure providers necessary to
              operate KinCare (Supabase for database and authentication, Vercel
              for hosting). These providers are contractually bound to protect
              your data and may not use it for their own purposes.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Emergency QR card pages are accessible without login by design —
              you control which fields are visible using the visibility controls
              in the app.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Data retention
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Your data is retained for as long as your account is active. You
              may delete individual care profiles or your entire account at any
              time. Upon account deletion, all associated data is permanently
              removed from our systems within 30 days.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Your rights
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Depending on your location, you may have the right to access,
              correct, export, or delete your personal data. To exercise any of
              these rights, contact us at{" "}
              <a
                href="mailto:privacy@kincare.app"
                className="font-medium text-[#45785A] underline-offset-2 hover:underline"
              >
                privacy@kincare.app
              </a>
              .
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Contact
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Questions about this policy? Email us at{" "}
              <a
                href="mailto:privacy@kincare.app"
                className="font-medium text-[#45785A] underline-offset-2 hover:underline"
              >
                privacy@kincare.app
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
