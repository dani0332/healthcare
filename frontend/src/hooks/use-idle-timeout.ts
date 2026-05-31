import { useEffect, useRef } from 'react';

const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;

type UseIdleTimeoutOptions = {
  enabled: boolean;
  timeoutMs?: number;
  onTimeout: () => void;
};

export function useIdleTimeout({ enabled, timeoutMs = DEFAULT_IDLE_TIMEOUT_MS, onTimeout }: UseIdleTimeoutOptions) {
  const timeoutRef = useRef<number | null>(null);
  const onTimeoutRef = useRef(onTimeout);

  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }

    const resetTimeout = () => {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = window.setTimeout(() => {
        onTimeoutRef.current();
      }, timeoutMs);
    };

    const activityEvents: Array<keyof WindowEventMap> = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];

    const handleActivity = () => {
      resetTimeout();
    };

    resetTimeout();

    activityEvents.forEach((eventName) => {
      window.addEventListener(eventName, handleActivity, { passive: true });
    });

    return () => {
      if (timeoutRef.current) {
        window.clearTimeout(timeoutRef.current);
      }

      activityEvents.forEach((eventName) => {
        window.removeEventListener(eventName, handleActivity);
      });
    };
  }, [enabled, timeoutMs]);
}
