import { redirect } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { getAccountInfo, getUserPreferences } from '@/app/actions/settings'
import { AccountForm } from '@/components/settings/account-form'
import { CareProfilesSection } from '@/components/settings/care-profiles-section'
import { PasswordForm } from '@/components/settings/password-form'
import { NotificationsForm } from '@/components/settings/notifications-form'
import { DeleteAccountSection } from '@/components/settings/delete-account-section'
import { getDeletionStatus } from '@/app/actions/delete-account'
import { SubscriptionSection } from '@/components/settings/subscription-section'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: factors } = await supabase.auth.mfa.listFactors()
  const isMfaEnabled = (factors?.totp?.length ?? 0) > 0

  // TODO: Replace with real Stripe subscription
  // data when Stripe is integrated
  const currentPlan = 'essential' as const
  const billingPeriod = null
  const nextBillingDate = null
  const trialEndsAt = null

  const [account, prefs] = await Promise.all([
    getAccountInfo(),
    getUserPreferences(),
  ])
  const [{ data: preference }, { data: profileRows }] = await Promise.all([
    supabase
      .from('user_preferences')
      .select('mode')
      .eq('user_id', user.id)
      .single(),
    supabase
      .from('care_profiles')
      .select('id, full_name, is_self')
      .eq('owner_id', user.id),
  ])
  const mode =
    preference?.mode === 'self' || preference?.mode === 'caregiver'
      ? preference.mode
      : null
  const hasSelfProfile = (profileRows ?? []).some((p) => Boolean((p as { is_self: boolean | null }).is_self))
  const hasLovedOneProfile = (profileRows ?? []).some((p) => !(p as { is_self: boolean | null }).is_self)
  const profiles = (profileRows ?? []).map((p) => ({
    id: (p as { id: string }).id,
    fullName: ((p as { full_name: string | null }).full_name ?? '').trim() || 'Unnamed profile',
  }))
  const { isScheduled, deletionDueAt } = await getDeletionStatus()

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-2xl px-4 sm:px-6">
        <div className="mb-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
            KinCare
          </p>
          <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            Settings
          </h1>
          <p className="mt-1 text-sm text-[#5C6D5F]">
            Manage your account, security, and notification preferences.
          </p>
          <Link
            href="/pricing"
            className="mt-2 inline-flex text-sm text-[#7BAE8A] underline underline-offset-2 transition-colors hover:text-[#4A7A5C]"
          >
            View all plans →
          </Link>
        </div>

        <div className="space-y-6">
          <SubscriptionSection
            currentPlan={currentPlan}
            billingPeriod={billingPeriod}
            nextBillingDate={nextBillingDate}
            trialEndsAt={trialEndsAt}
          />

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <h2 className="font-display text-xl text-[#1A2E22]">Account</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Update your display name and view your account details.
            </p>
            <div className="mt-6">
              <AccountForm
                initialFullName={account.fullName}
                email={account.email}
                provider={account.provider}
                initials={account.initials}
              />
              <CareProfilesSection
                mode={mode}
                hasSelfProfile={hasSelfProfile}
                hasLovedOneProfile={hasLovedOneProfile}
                profiles={profiles}
              />
            </div>
          </section>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">
              Data Export
            </p>
            <p className="mb-4 text-sm text-[#5C6D5F]">
              Download a complete copy of your KinCare health data as a PDF report.
              This includes all care profiles, medications, vitals, appointments,
              documents, contacts, and care circle information. Required under HIPAA
              Right of Access.
            </p>
            <Link
              href="/report"
              className="inline-flex items-center gap-2 rounded-2xl border border-[#7BAE8A] bg-white px-5 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              Export my data
            </Link>
          </div>

          {account.provider === 'email' ? (
            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl text-[#1A2E22]">Password</h2>
              <p className="mt-1 text-sm text-[#5C6D5F]">
                Change your password. You will need your current password to make changes.
              </p>
              <div className="mt-6">
                <PasswordForm />
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
              <h2 className="font-display text-xl text-[#1A2E22]">Password</h2>
              <p className="mt-2 text-sm text-[#5C6D5F]">
                You signed in with{' '}
                <span className="font-medium capitalize text-[#1A2E22]">
                  {account.provider}
                </span>
                . Password management is handled by your provider.
              </p>
            </section>
          )}

          {/* Two-Factor Authentication */}
          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h2 className="font-display text-lg text-[#1A2E22]">
              Two-factor authentication
            </h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Add an extra layer of security by requiring a verification code when
              you sign in.
            </p>
            <div className="mt-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-[#1A2E22]">
                  {isMfaEnabled
                    ? 'Two-factor authentication is enabled'
                    : 'Two-factor authentication is disabled'}
                </p>
                <p className="mt-0.5 text-xs text-[#5C6D5F]">
                  {isMfaEnabled
                    ? 'Your account is protected with an authenticator app.'
                    : 'Protect your account with an authenticator app.'}
                </p>
              </div>
              <Link
                href="/mfa?from=settings"
                className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-4 py-2 text-sm font-medium text-[#1A2E22] transition-colors hover:border-[#7BAE8A] hover:bg-white"
              >
                {isMfaEnabled ? 'Manage' : 'Enable'}
              </Link>
            </div>
          </section>

          <div className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">
              Audit Log
            </p>
            <p className="mb-4 text-sm text-[#5C6D5F]">
              View a complete record of all actions taken in your
              account including data access, changes, and deletions.
              Retained for 6 years per HIPAA requirements.
            </p>
            <Link
              href="/audit-log"
              className="inline-flex items-center gap-2 rounded-2xl border border-[#7BAE8A] bg-white px-5 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" strokeLinecap="round" strokeLinejoin="round"/>
                <polyline points="14 2 14 8 20 8" strokeLinecap="round" strokeLinejoin="round"/>
                <line x1="16" y1="13" x2="8" y2="13" strokeLinecap="round"/>
                <line x1="16" y1="17" x2="8" y2="17" strokeLinecap="round"/>
              </svg>
              View audit log
            </Link>
          </div>

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <h2 className="font-display text-xl text-[#1A2E22]">Notifications</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Choose what you want to be reminded about.
            </p>
            <div className="mt-6">
              <NotificationsForm initialPrefs={prefs} />
            </div>
          </section>

          {/* Danger Zone */}
          <section className="mt-8 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D] mb-5">
              Danger Zone
            </p>
            <DeleteAccountSection
              isScheduled={isScheduled}
              deletionDueAt={deletionDueAt}
            />
          </section>
        </div>
      </div>
    </main>
  )
}
