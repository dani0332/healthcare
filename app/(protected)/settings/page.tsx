import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getAccountInfo, getUserPreferences } from '@/app/actions/settings'
import { AccountForm } from '@/components/settings/account-form'
import { PasswordForm } from '@/components/settings/password-form'
import { NotificationsForm } from '@/components/settings/notifications-form'

export default async function SettingsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const [account, prefs] = await Promise.all([
    getAccountInfo(),
    getUserPreferences(),
  ])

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
        </div>

        <div className="space-y-6">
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
            </div>
          </section>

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

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <h2 className="font-display text-xl text-[#1A2E22]">Notifications</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Choose what you want to be reminded about.
            </p>
            <div className="mt-6">
              <NotificationsForm initialPrefs={prefs} />
            </div>
          </section>
        </div>
      </div>
    </main>
  )
}
