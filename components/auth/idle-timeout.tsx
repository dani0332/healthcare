"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

const ACTIVITY_EVENTS: Array<keyof WindowEventMap> = [
  "click",
  "keydown",
  "mousemove",
  "scroll",
  "touchstart",
];

export function IdleTimeout() {
  const router = useRouter();
  const supabase = createClient();
  const [showWarning, setShowWarning] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const warningRef = useRef<number | null>(null);

  const handleStaySignedIn = async () => {
    await supabase.auth.refreshSession();
    setShowWarning(false);
    window.dispatchEvent(new Event("mousemove"));
  };

  useEffect(() => {
    const resetTimer = () => {
      setShowWarning(false);
      if (warningRef.current) window.clearTimeout(warningRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);

      warningRef.current = window.setTimeout(() => {
        setShowWarning(true);
      }, 12 * 60 * 1000);

      timeoutRef.current = window.setTimeout(async () => {
        setShowWarning(false);
        await supabase.auth.signOut();
        router.replace("/login?timeout=1");
      }, 15 * 60 * 1000);
    };

    resetTimer();
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, resetTimer, { passive: true }),
    );

    return () => {
      if (warningRef.current) window.clearTimeout(warningRef.current);
      if (timeoutRef.current) window.clearTimeout(timeoutRef.current);

      ACTIVITY_EVENTS.forEach((event) =>
        window.removeEventListener(event, resetTimer),
      );
    };
  }, [router]);

  if (!showWarning) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 w-80 rounded-2xl bg-[#1A2E22] p-5 shadow-lg">
      <p className="font-[family-name:var(--font-lora)] text-base font-semibold text-white">
        Session expiring soon
      </p>
      <p className="mt-1 text-sm text-white/80">
        You'll be signed out in 3 minutes due to inactivity.
      </p>
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            void supabase.auth.signOut().then(() => router.replace("/login"));
          }}
          className="px-3 py-2 text-sm text-white/60 transition hover:text-white"
        >
          Sign out
        </button>
        <button
          type="button"
          onClick={() => void handleStaySignedIn()}
          className="rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-medium text-[#1A2E22] transition hover:opacity-90"
        >
          Stay signed in
        </button>
      </div>
    </div>
  );
}
