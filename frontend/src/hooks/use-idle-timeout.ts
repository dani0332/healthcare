import { useCallback, useEffect, useRef, useState } from 'react';

const DEFAULT_IDLE_TIMEOUT_MS = 30 * 60 * 1000;
const DEFAULT_WARNING_MS = 3 * 60 * 1000;
const ACTIVITY_STORAGE_KEY = 'wellunacare:last-activity-at';
const ACTIVITY_WRITE_THROTTLE_MS = 5_000;

type UseIdleTimeoutOptions = {
  enabled: boolean;
  timeoutMs?: number;
  warningMs?: number;
  onTimeout: () => void;
};

function readLastActivity() {
  const stored = Number(window.localStorage.getItem(ACTIVITY_STORAGE_KEY));
  return Number.isFinite(stored) && stored > 0 ? stored : Date.now();
}

export function useIdleTimeout({
  enabled,
  timeoutMs = DEFAULT_IDLE_TIMEOUT_MS,
  warningMs = DEFAULT_WARNING_MS,
  onTimeout,
}: UseIdleTimeoutOptions) {
  const onTimeoutRef = useRef(onTimeout);
  const lastWriteRef = useRef(0);
  const timedOutRef = useRef(false);
  const [isWarningVisible, setIsWarningVisible] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(Math.ceil(warningMs / 1000));

  onTimeoutRef.current = onTimeout;

  const recordActivity = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastWriteRef.current < ACTIVITY_WRITE_THROTTLE_MS) return;

    lastWriteRef.current = now;
    timedOutRef.current = false;
    window.localStorage.setItem(ACTIVITY_STORAGE_KEY, String(now));
    setIsWarningVisible(false);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setIsWarningVisible(false);
      return undefined;
    }

    recordActivity(true);

    const checkIdleTime = () => {
      const idleFor = Date.now() - readLastActivity();
      const remaining = timeoutMs - idleFor;

      if (remaining <= 0) {
        if (!timedOutRef.current) {
          timedOutRef.current = true;
          setIsWarningVisible(false);
          onTimeoutRef.current();
        }
        return;
      }

      if (remaining <= warningMs) {
        setSecondsRemaining(Math.max(1, Math.ceil(remaining / 1000)));
        setIsWarningVisible(true);
      } else {
        setIsWarningVisible(false);
      }
    };

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'pointermove',
      'click',
      'keydown',
      'scroll',
      'touchstart',
      'focus',
    ];
    const handleActivity = () => recordActivity();
    const handleVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const idleFor = Date.now() - readLastActivity();
      if (idleFor >= timeoutMs) {
        checkIdleTime();
      } else {
        recordActivity(true);
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACTIVITY_STORAGE_KEY) checkIdleTime();
    };

    activityEvents.forEach((eventName) => window.addEventListener(eventName, handleActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('storage', handleStorage);
    const intervalId = window.setInterval(checkIdleTime, 1_000);
    checkIdleTime();

    return () => {
      window.clearInterval(intervalId);
      activityEvents.forEach((eventName) => window.removeEventListener(eventName, handleActivity));
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('storage', handleStorage);
    };
  }, [enabled, recordActivity, timeoutMs, warningMs]);

  return { isWarningVisible, secondsRemaining, recordActivity };
}
