'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLogoutMutation } from '@/store/api/authApi';
import { refreshAuthSession } from '@/store/api/axios-base-query';
import { useAppSelector } from '@/store/hooks';
import { selectAuthStatus, selectIsAuthenticated } from '@/store/slices/authSlice';
import { useIdleTimeout } from '@/hooks/use-idle-timeout';
import { authRoutes } from '@/lib/routes';
import { isRememberedDevice, REMEMBERED_IDLE_TIMEOUT_MS } from '@/lib/remembered-device';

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
      router.replace(`${authRoutes.userLogin}?timeout=1`);
    }
  }, [logout, router]);

  // A device the person asked to stay signed in on gets a long idle window rather than no
  // idle window: "keep me signed in" is about not retyping a password every afternoon, not
  // about leaving health records open on a screen indefinitely.
  const [rememberedDevice, setRemembered] = useState(false);
  useEffect(() => {
    setRemembered(isRememberedDevice());
  }, [isAuthenticated]);

  const { isWarningVisible, secondsRemaining, recordActivity } = useIdleTimeout({
    enabled,
    onTimeout: handleTimeout,
    timeoutMs: rememberedDevice ? REMEMBERED_IDLE_TIMEOUT_MS : undefined,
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

  return (
    <aside
      className="fixed bottom-6 right-6 z-[100] w-80 max-w-[calc(100vw-3rem)] rounded-2xl bg-[#1A2E22] p-5 shadow-lg"
      role="alertdialog"
      aria-labelledby="session-warning-title"
      aria-describedby="session-warning-description"
    >
        <h2 id="session-warning-title" className="font-display text-base font-semibold text-white">
          Session expiring soon
        </h2>
        <p id="session-warning-description" className="mt-1 text-sm text-white/80">
          You&apos;ll be signed out in {Math.max(1, Math.ceil(secondsRemaining / 60))} minute{secondsRemaining > 60 ? 's' : ''} due to inactivity.
        </p>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={handleTimeout} className="px-3 py-2 text-sm text-white/60 transition hover:text-white">
            Sign out
          </button>
          <button
            type="button"
            onClick={async () => {
              recordActivity(true);
              try { await refreshAuthSession(); } catch { /* handled by the next authenticated request */ }
            }}
            className="rounded-lg bg-[#0B8738] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
          >
            Stay signed in
          </button>
        </div>
    </aside>
  );
}
