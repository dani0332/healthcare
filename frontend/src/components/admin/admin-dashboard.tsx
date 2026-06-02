'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useLogoutMutation, useMeQuery } from '@/store/api/authApi';
import { useAppSelector } from '@/store/hooks';
import { authRoutes } from '@/lib/routes';
import { selectAuthInitialized, selectAuthUser, selectIsAuthenticated } from '@/store/slices/authSlice';
import { SessionTimeoutController } from '@/components/layout/session-timeout-controller';

export function AdminDashboard() {
  const router = useRouter();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const user = useAppSelector(selectAuthUser);
  const shouldHydrateSession = !authInitialized || !isAuthenticated;
  const { isLoading, isFetching } = useMeQuery(undefined, {
    skip: !shouldHydrateSession,
  });
  const [logout] = useLogoutMutation();
  const isResolvingSession = !authInitialized || (!isAuthenticated && (isLoading || isFetching));

  useEffect(() => {
    if (isResolvingSession) {
      return;
    }

    if (!isAuthenticated || !user) {
      router.replace(authRoutes.adminLogin);
      return;
    }

    if (!user.isAdmin) {
      router.replace(authRoutes.dashboard);
    }
  }, [isAuthenticated, isResolvingSession, router, user]);

  const handleSignOut = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Session may already be gone.
    } finally {
      toast.success('You have been signed out.');
      router.replace(authRoutes.adminLogin);
    }
  };

  if (isResolvingSession || !user || !user.isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3eee8] px-6 text-[#1a2e22]">
        <div className="rounded-[1.75rem] border border-[#e8e0d8] bg-white px-6 py-5 text-sm font-medium text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading admin dashboard...
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="min-h-screen bg-[#f3eee8] px-4 py-6 text-[#1a2e22] sm:px-6 lg:px-8">
        <div className="mx-auto flex min-h-[calc(100vh-3rem)] max-w-5xl flex-col gap-6">
          <header className="sticky top-0 z-20 rounded-[1.75rem] border border-[#e8e0d8] bg-white px-6 py-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:px-8">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Admin workspace</p>
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em]">
                  Welcome to Admin Dashboard
                </h1>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-[#5c6d5f]">
                  You are signed in as an approved administrator. Use this space to review system activity and manage the platform.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex h-11 items-center justify-center rounded-full bg-[#1a2e22] px-5 text-sm font-semibold text-white transition hover:bg-[#274131]"
              >
                Sign out
              </button>
            </div>
          </header>

          <section className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
            <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Overview</p>
              <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em]">
                Admin controls coming soon
              </h2>
              <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
                This is the dedicated admin landing page. User accounts will continue to land on the standard dashboard while
                admin accounts stay here.
              </p>
            </article>

            <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Shortcuts</p>
              <div className="mt-4 space-y-3">
                <Link
                  href={authRoutes.adminLogin}
                  className="flex h-12 items-center justify-center rounded-full border border-[#e6ddd3] px-5 text-sm font-semibold text-[#1a2e22] transition hover:bg-[#faf7f3]"
                >
                  Back to admin login
                </Link>
              </div>
            </article>
          </section>
        </div>
      </main>
      <SessionTimeoutController />
    </>
  );
}
