import Link from 'next/link'

export const metadata = {
  title: 'HIPAA Notice of Privacy Practices | KinCare',
  description: 'KinCare\'s Notice of Privacy Practices describing how we use and protect your health information.',
}

export default function HipaaNoticePage() {
  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 sm:py-24">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] hover:text-[#1A2E22] mb-10">
          ← Back to home
        </Link>

        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
        <h1 className="font-display mt-2 text-4xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          Notice of Privacy Practices
        </h1>
        <p className="mt-3 text-lg text-[#5C6D5F]">Last updated: April 2026</p>

        <div className="mt-6 rounded-xl border border-[#7BAE8A]/40 bg-[#EBF4EE] px-5 py-4">
          <p className="text-sm font-semibold text-[#2d5c3d]">
            THIS NOTICE DESCRIBES HOW HEALTH INFORMATION ABOUT YOU MAY BE USED AND DISCLOSED AND HOW YOU CAN GET ACCESS TO THIS INFORMATION. PLEASE REVIEW IT CAREFULLY.
          </p>
        </div>

        <div className="mt-10 space-y-8">

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">Our Commitment to Your Privacy</h2>
            <p className="mt-4 leading-relaxed text-[#5C6D5F]">
              KinCare is committed to protecting the privacy of your health information. We are required by law to maintain the privacy of Protected Health Information (PHI), to provide you with this Notice of our legal duties and privacy practices, and to follow the terms of the Notice currently in effect.
            </p>
            <p className="mt-3 leading-relaxed text-[#5C6D5F]">
              This Notice applies to all health information created, received, maintained, or transmitted by KinCare in connection with the services we provide. This includes information entered by you or your authorized care circle members.
            </p>
          </section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">How We May Use and Disclose Your Health Information</h2>
            <p className="mt-4 text-sm text-[#8A9A8D]">The following describes the ways we may use and disclose health information that identifies you.</p>

            <div className="mt-5 space-y-5">
              <div>
                <p className="font-semibold text-[#1A2E22]">Care Coordination</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  We use your health information to provide care coordination services — including tracking medications, appointments, vitals, symptoms, and daily care activities. We may share this information with care circle members you have authorized to access your profile.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Emergency Situations</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  If you enable the QR emergency card feature, selected health information will be accessible to emergency responders who scan your card. You control which fields are included. This disclosure is made with your explicit consent through your visibility settings.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Healthcare Operations</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  We may use health information for our internal operations, including quality assessment, improving our services, and training activities. Any such use involves de-identified or aggregated data only — never individually identifiable health information.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">As Required by Law</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  We may disclose health information when required to do so by federal, state, or local law, including disclosures to public health authorities, law enforcement, or in response to a valid court order or subpoena.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Business Associates</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  We share health information with third-party service providers (business associates) who assist us in operating KinCare, including Supabase (database and storage), Vercel (hosting), and Anthropic (AI features). Each business associate is bound by a Business Associate Agreement requiring them to protect your information.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">AI-Assisted Features</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  If you use the Ask AI feature, queries are processed by Anthropic's Claude API. KinCare does not use your health information to train AI models. You should not enter highly sensitive information such as Social Security numbers through the AI feature.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">Uses and Disclosures Requiring Your Authorization</h2>
            <p className="mt-4 leading-relaxed text-[#5C6D5F]">
              Other uses and disclosures of your health information not described in this Notice will be made only with your written authorization. You may revoke an authorization at any time by contacting us, except to the extent that we have already taken action in reliance on it.
            </p>
            <p className="mt-3 leading-relaxed text-[#5C6D5F]">
              We will never sell your health information. We will never use or disclose your health information for marketing purposes without your explicit authorization.
            </p>
          </section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">Your Rights Regarding Your Health Information</h2>
            <p className="mt-4 text-sm text-[#8A9A8D]">You have the following rights with respect to your health information:</p>

            <div className="mt-5 space-y-5">
              <div>
                <p className="font-semibold text-[#1A2E22]">Right to Access</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to inspect and obtain a copy of your health information. You may request a copy at any time through the Settings page. We will provide your data within 30 days of your request. A PDF export of all your health data is available at any time from your <Link href="/settings" className="font-medium text-[#45785A] underline-offset-2 hover:underline">Settings page</Link>.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Right to Amend</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to request that we amend your health information if you believe it is incorrect or incomplete. You may update your information directly through the KinCare application at any time.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Right to an Accounting of Disclosures</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to request a list of disclosures we have made of your health information. Your complete audit log — a record of all actions taken in your account — is available at any time from your <Link href="/audit-log" className="font-medium text-[#45785A] underline-offset-2 hover:underline">Audit Log page</Link>.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Right to Request Restrictions</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to request restrictions on how we use or disclose your health information. You may control what information is shared through the QR emergency card visibility settings. For other restriction requests, contact us at <a href="mailto:privacy@kincare.app" className="font-medium text-[#45785A] underline-offset-2 hover:underline">privacy@kincare.app</a>.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Right to Confidential Communications</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to request that we communicate with you about health matters in a certain way or at a certain location. Contact us at <a href="mailto:privacy@kincare.app" className="font-medium text-[#45785A] underline-offset-2 hover:underline">privacy@kincare.app</a> to make such a request.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Right to a Paper Copy of This Notice</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to a paper copy of this Notice at any time, even if you have agreed to receive it electronically. Contact us at <a href="mailto:privacy@kincare.app" className="font-medium text-[#45785A] underline-offset-2 hover:underline">privacy@kincare.app</a> to request a copy.
                </p>
              </div>

              <div>
                <p className="font-semibold text-[#1A2E22]">Right to Delete Your Account</p>
                <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
                  You have the right to request deletion of your account and all associated health information. Account deletion can be initiated from your <Link href="/settings" className="font-medium text-[#45785A] underline-offset-2 hover:underline">Settings page</Link>. A 30-day grace period applies before permanent deletion.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">How to File a Complaint</h2>
            <p className="mt-4 leading-relaxed text-[#5C6D5F]">
              If you believe your privacy rights have been violated, you may file a complaint with KinCare or with the U.S. Department of Health and Human Services Office for Civil Rights.
            </p>
            <p className="mt-3 leading-relaxed text-[#5C6D5F]">
              To file a complaint with KinCare, contact us at <a href="mailto:privacy@kincare.app" className="font-medium text-[#45785A] underline-offset-2 hover:underline">privacy@kincare.app</a>. We will not retaliate against you for filing a complaint.
            </p>
            <p className="mt-3 leading-relaxed text-[#5C6D5F]">
              To file a complaint with HHS, visit <a href="https://www.hhs.gov/hipaa/filing-a-complaint" target="_blank" rel="noopener noreferrer" className="font-medium text-[#45785A] underline-offset-2 hover:underline">hhs.gov/hipaa/filing-a-complaint</a> or call 1-800-368-1019.
            </p>
          </section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">Changes to This Notice</h2>
            <p className="mt-4 leading-relaxed text-[#5C6D5F]">
              We reserve the right to change this Notice and to make the revised Notice effective for health information we already have as well as any information we receive in the future. We will post the current Notice on our website and make it available upon request. The effective date will appear at the top of the Notice.
            </p>
          </section>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 sm:p-8">
            <h2 className="font-display text-2xl text-[#1A2E22]">Contact Us</h2>
            <p className="mt-4 leading-relaxed text-[#5C6D5F]">
              For questions about this Notice or our privacy practices:
            </p>
            <div className="mt-3 space-y-1 text-sm text-[#5C6D5F]">
              <p><strong className="text-[#1A2E22]">KinCare Privacy Officer</strong></p>
              <p>Email: <a href="mailto:privacy@kincare.app" className="font-medium text-[#45785A] underline-offset-2 hover:underline">privacy@kincare.app</a></p>
              <p>[Insert mailing address]</p>
            </div>
          </section>

        </div>
      </div>
    </main>
  )
}
