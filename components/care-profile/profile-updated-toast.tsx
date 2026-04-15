"use client";

import { useEffect, useState } from "react";

type Props = {
  message?: string;
};

export function ProfileUpdatedToast({
  message = "Profile updated successfully.",
}: Props) {
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(false), 4200);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div className="fixed right-4 top-20 z-50 w-[min(92vw,360px)] rounded-xl border border-[#7BAE8A]/40 bg-white p-3 shadow-lg">
      <div className="flex items-start gap-2">
        <span className="mt-0.5 h-2.5 w-2.5 rounded-full bg-[#7BAE8A]" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#1A2E22]">Saved</p>
          <p className="text-sm text-[#5C6D5F]">{message}</p>
        </div>
        <button
          type="button"
          onClick={() => setVisible(false)}
          className="rounded-md px-1 text-[#8A9A8D] transition hover:bg-[#F3EEE8] hover:text-[#1A2E22]"
          aria-label="Dismiss"
        >
          ×
        </button>
      </div>
    </div>
  );
}
