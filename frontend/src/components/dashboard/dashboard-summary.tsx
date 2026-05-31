'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { formatDisplayDate } from '@/lib/date';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';
import { selectActiveProfile } from '@/store/slices/profileSlice';
import type { DashboardStat } from '@/types/dashboard';
import { authRoutes, profileRoutes } from '@/lib/routes';

const statToneClasses: Record<DashboardStat['tone'], string> = {
  sage: 'bg-[#ebf4ee] text-[#4a7a5c]',
  amber: 'bg-[#fdf0e8] text-[#8b4a24]',
  slate: 'bg-[#f1efe9] text-[#5c6d5f]',
  blue: 'bg-[#e9eff8] text-[#37516c]',
};

export function DashboardSummary() {
  const router = useRouter();
  const user = useAppSelector(selectAuthUser);
  const activeProfile = useAppSelector(selectActiveProfile);

  useEffect(() => {
    if (user?.isAdmin) {
      router.replace(authRoutes.adminDashboard);
    }
  }, [router, user?.isAdmin]);

  const stats = useMemo<DashboardStat[]>(
    () => [
      {
        label: 'Account',
        value: user?.fullName?.trim() || 'Primary account',
        detail: user?.email ?? 'No email available',
        tone: 'sage',
      },
      {
        label: 'Email status',
        value: user?.emailVerified ? 'Verified' : 'Not verified',
        detail: user?.emailVerified ? 'Inbox verification is complete.' : 'Finish verification from your email inbox.',
        tone: user?.emailVerified ? 'sage' : 'amber',
      },
      {
        label: 'MFA',
        value: user?.mfaEnabled ? 'Enabled' : 'Off',
        detail: user?.mfaEnabled ? 'Two-step login protection is active.' : 'Set up MFA to harden your login.',
        tone: user?.mfaEnabled ? 'sage' : 'blue',
      },
      {
        label: 'Credentials updated',
        value: formatDisplayDate(user?.credentialsUpdatedAt ?? null),
        detail: 'Password or MFA changes will refresh this timestamp.',
        tone: 'slate',
      },
    ],
    [user],
  );

  if (user?.isAdmin) {
    return null;
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 1 shell</p>
            <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Welcome back{user?.fullName ? `, ${user.fullName}` : ''}.
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              This dashboard is the protected workspace shell for Week 1. It gives you an overview of your account,
              security status, and next setup steps while the care modules are being built.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={authRoutes.settings}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              Open settings
            </Link>
            <Link
              href={profileRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Manage profiles
            </Link>
            {!user?.mfaEnabled ? (
              <Link
                href={authRoutes.userMfa}
                className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
              >
                Set up MFA
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => (
            <article key={stat.label} className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{stat.label}</p>
              <p className="mt-2 text-xl font-semibold text-[#1a2e22]">{stat.value}</p>
              <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">{stat.detail}</p>
              <span className={`mt-4 inline-flex rounded-full px-2.5 py-1 text-[11px] font-semibold ${statToneClasses[stat.tone]}`}>
                {stat.tone === 'amber' ? 'Action needed' : stat.tone === 'blue' ? 'Optional step' : 'Healthy state'}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.4fr_0.9fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Workspace context</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Active profile
          </h3>
          {activeProfile ? (
            <div className="mt-4 rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-lg font-semibold text-[#1a2e22]">{activeProfile.label}</p>
              <p className="mt-1 text-sm leading-6 text-[#5c6d5f]">{activeProfile.description}</p>
              {activeProfile.badge ? (
                <span className="mt-3 inline-flex rounded-full bg-[#ebf4ee] px-3 py-1 text-xs font-semibold text-[#4a7a5c]">
                  {activeProfile.badge}
                </span>
              ) : null}
              <div className="mt-4">
                <Link
                  href={profileRoutes.detail(activeProfile.id)}
                  className="rounded-full border border-[#e6ddd3] px-3 py-1.5 text-xs font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
                >
                  Open profile
                </Link>
              </div>
            </div>
          ) : (
            <p className="mt-4 text-sm leading-6 text-[#5c6d5f]">
              No care profile is connected yet. The switcher is ready for when the first profile is created.
            </p>
          )}
        </article>

        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Next step</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Finish security setup
          </h3>
          <ul className="mt-4 space-y-3 text-sm leading-6 text-[#5c6d5f]">
            <li className="rounded-2xl bg-[#faf7f3] px-4 py-3">Verify your email to keep the account active.</li>
            <li className="rounded-2xl bg-[#faf7f3] px-4 py-3">Enable MFA for stronger login protection.</li>
            <li className="rounded-2xl bg-[#faf7f3] px-4 py-3">Use settings to review the signed-in account details.</li>
          </ul>
        </article>
      </section>
    </div>
  );
}
