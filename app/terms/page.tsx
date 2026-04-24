import Link from "next/link";

export default function TermsPage() {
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
          Terms of Service
        </h1>
        <p className="mt-2 text-sm text-[#8A9A8D]">Last updated: April 2026</p>

        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Acceptance of terms
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              By creating an account or using KinCare, you agree to these Terms
              of Service. If you do not agree, do not use KinCare. These terms
              apply to all users of the service.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Geographic Restrictions
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare is intended for use by residents of the United States
              only. By creating an account or using the KinCare platform, you
              confirm that you are a current resident of the United States. We
              do not knowingly provide services to residents of the European
              Union, European Economic Area, or United Kingdom. If you are
              accessing KinCare from outside the United States, you are not
              authorized to use this service and must not create an account.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Description of service
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare is a personal health management tool designed for family
              caregivers. It allows you to create and maintain care profiles,
              track medications and appointments, and generate emergency QR
              cards for the people in your care.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare is not a medical device, does not provide medical advice,
              and is not a substitute for professional medical care. Always
              consult a licensed healthcare provider for medical decisions.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Your responsibilities
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              You are responsible for the accuracy of the information you enter
              into KinCare. You must have appropriate authorization to manage
              health information for any person whose profile you create. You
              agree not to use KinCare for any unlawful purpose.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Account security
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              You are responsible for maintaining the confidentiality of your
              account credentials. You agree to notify us immediately at{" "}
              <a
                href="mailto:support@kincare.app"
                className="font-medium text-[#45785A] underline-offset-2 hover:underline"
              >
                support@kincare.app
              </a>{" "}
              if you suspect unauthorized access to your account.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Limitation of liability
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare is provided &quot;as is&quot; without warranty of any kind.
              To the maximum extent permitted by law, KinCare and its operators
              shall not be liable for any indirect, incidental, or consequential
              damages arising from your use of the service.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Changes to terms
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              We may update these terms from time to time. Continued use of
              KinCare after changes are posted constitutes acceptance of the
              updated terms. We will notify you of material changes by email.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Contact
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Questions about these terms? Email{" "}
              <a
                href="mailto:support@kincare.app"
                className="font-medium text-[#45785A] underline-offset-2 hover:underline"
              >
                support@kincare.app
              </a>
              .
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
