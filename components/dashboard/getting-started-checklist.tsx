"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useTransition } from "react";
import { dismissChecklist } from "@/app/actions/onboarding";

type ChecklistItem = {
  key: "profile" | "medication" | "card" | "invite";
  label: string;
  complete: boolean;
  actionLabel: string;
  href: string;
};

type Props = {
  items: ChecklistItem[];
  dismissed: boolean;
};

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden>
      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function GettingStartedChecklist({ items, dismissed }: Props) {
  const [hidden, setHidden] = useState(dismissed);
  const [isPending, startTransition] = useTransition();
  const completed = useMemo(() => items.filter((i) => i.complete).length, [items]);
  const allComplete = completed === items.length && items.length > 0;

  useEffect(() => {
    if (!allComplete || hidden) return;
    const timer = window.setTimeout(() => {
      startTransition(async () => {
        const result = await dismissChecklist();
        if ("success" in result) {
          setHidden(true);
        }
      });
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [allComplete, hidden, startTransition]);

  if (hidden || dismissed) return null;

  return (
    <section className="mb-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-display text-base font-semibold text-[#1A2E22]">Getting Started</h3>
        <p className="text-xs text-[#5C6D5F]">
          {completed} of {items.length} complete
        </p>
      </div>

      <div className="mt-3 h-1.5 w-full rounded-full bg-[#E8E0D8]">
        <div
          className="h-1.5 rounded-full bg-[#7BAE8A] transition-all duration-500"
          style={{ width: `${(completed / items.length) * 100}%` }}
        />
      </div>

      {allComplete ? (
        <p className="py-2 text-center text-sm text-[#4A7A5C]">
          🎉 You&apos;re all set! KinCare is ready to use.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {items.map((item) => (
            <li key={item.key} className="flex items-center gap-3">
              {item.complete ? (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7BAE8A] text-white">
                  <CheckIcon />
                </span>
              ) : (
                <span className="h-5 w-5 rounded-full border-2 border-[#E8E0D8]" aria-hidden />
              )}
              <span
                className={`flex-1 text-sm ${
                  item.complete ? "text-[#5C6D5F] line-through" : "text-[#1A2E22]"
                }`}
              >
                {item.label}
              </span>
              {!item.complete ? (
                <Link href={item.href} className="text-xs text-[#4A7A5C] hover:underline">
                  {item.actionLabel}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}

      {isPending ? <p className="mt-2 text-center text-xs text-[#8A9A8D]">Saving…</p> : null}
    </section>
  );
}
