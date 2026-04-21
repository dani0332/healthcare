import Link from "next/link";

export default function BaaPage() {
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
          Business Associate Agreement
        </h1>
        <p className="mt-2 text-sm text-[#8A9A8D]">Last updated: April 2026</p>

        <div className="mt-8 space-y-4">
          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Overview
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              This Business Associate Agreement (&quot;BAA&quot;) describes the
              relationship between KinCare and covered entities or business
              associates that use KinCare in connection with protected health
              information (&quot;PHI&quot;) as defined under HIPAA.
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare is designed for personal family caregiving. If you are
              using KinCare in a covered entity context and require a signed
              BAA, please contact us at the address below.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Permitted uses and disclosures
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare agrees to use and disclose PHI only as permitted or
              required by this Agreement or as required by law. KinCare will
              not use or disclose PHI in a manner that would violate HIPAA if
              done by the covered entity.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Safeguards
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare will implement administrative, physical, and technical
              safeguards that reasonably and appropriately protect the
              confidentiality, integrity, and availability of electronic PHI
              that it creates, receives, maintains, or transmits on behalf of
              the covered entity.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Breach notification
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare will report to the covered entity any use or disclosure
              of PHI not provided for by this Agreement, including breaches of
              unsecured PHI, within 30 calendar days of discovery.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Subcontractors
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              KinCare will ensure that any subcontractors that create, receive,
              maintain, or transmit PHI on behalf of KinCare agree to the same
              restrictions and conditions that apply to KinCare with respect to
              such PHI, including execution of a BAA with each subcontractor.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Termination
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              Upon termination of the underlying service agreement, KinCare
              will, if feasible, return or destroy all PHI received from or
              created on behalf of the covered entity. If return or destruction
              is not feasible, KinCare will extend protections to the PHI and
              limit further use or disclosure.
            </p>
          </div>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg font-medium text-[#1A2E22]">
              Request a BAA
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              To request a signed BAA for your organization, contact us at{" "}
              <a
                href="mailto:compliance@kincare.app"
                className="font-medium text-[#45785A] underline-offset-2 hover:underline"
              >
                compliance@kincare.app
              </a>
              . Please include your organization name and a description of your
              intended use.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
