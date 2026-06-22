'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useLogoutMutation } from '@/store/api/authApi';
import { refreshAuthSession } from '@/store/api/axios-base-query';
import { useAppSelector } from '@/store/hooks';
import { selectAuthStatus, selectIsAuthenticated } from '@/store/slices/authSlice';
import { useIdleTimeout } from '@/hooks/use-idle-timeout';
import { authRoutes } from '@/lib/routes';

const ACTIVE_SESSION_REFRESH_MS = 10 * 60 * 1000;

export function SessionTimeoutController() {
  const router = useRouter();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authStatus = useAppSelector(selectAuthStatus);
  const [logout] = useLogoutMutation();
  const logoutStartedRef = useRef(false);
  const enabled = isAuthenticated && authStatus !== 'loading';

  const handleTimeout = useCallback(async () => {
    if (logoutStartedRef.current) return;
    logoutStartedRef.current = true;
    try {
      await logout().unwrap();
    } catch {
      // The server session may already have expired.
    } finally {
      toast.warning('You were signed out after 30 minutes of inactivity.');
      router.replace(authRoutes.userLogin);
    }
  }, [logout, router]);

  const { isWarningVisible, secondsRemaining, recordActivity } = useIdleTimeout({
    enabled,
    onTimeout: handleTimeout,
  });

  useEffect(() => {
    if (!enabled) return undefined;

    const keepSessionFresh = async () => {
      try {
        await refreshAuthSession();
      } catch {
        // A normal API request will retry refresh and resolve auth state if needed.
      }
    };

    const intervalId = window.setInterval(keepSessionFresh, ACTIVE_SESSION_REFRESH_MS);
    return () => window.clearInterval(intervalId);
  }, [enabled]);

  if (!isWarningVisible) return null;

  const minutes = Math.floor(secondsRemaining / 60);
  const seconds = secondsRemaining % 60;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/35 p-4" role="dialog" aria-modal="true" aria-labelledby="session-warning-title">
      <div className="w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
        <h2 id="session-warning-title" className="font-display text-2xl text-[#1A2E22]">Still there?</h2>
        <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
          For your privacy, you will be signed out after 30 minutes of inactivity.
        </p>
        <p className="mt-4 text-sm font-semibold text-[#1A2E22]">
          Signing out in {minutes}:{String(seconds).padStart(2, '0')}
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <button type="button" onClick={handleTimeout} className="rounded-full border border-[#E8E0D8] px-5 py-2 text-sm font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8]">
            Sign out
          </button>
          <button
            type="button"
            onClick={async () => {
              recordActivity(true);
              try { await refreshAuthSession(); } catch { /* handled by the next authenticated request */ }
            }}
            className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
          >
            Stay signed in
          </button>
        </div>
      </div>
    </div>
  );
}
