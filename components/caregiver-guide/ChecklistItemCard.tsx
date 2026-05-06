"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toggleGuideItem } from "@/app/actions/guide-progress";
import type { ChecklistItem } from "@/lib/caregiver-guide";

type Props = {
  item: ChecklistItem;
  initialChecked: boolean;
};

const featureHrefs: Record<string, string> = {
  medications: "/medications",
  documents: "/documents",
  "qr-card": "/qr-card",
  circle: "/circle",
};

export function ChecklistItemCard({ item, initialChecked }: Props) {
  const [checked, setChecked] = useState(initialChecked);
  const [isPending, startTransition] = useTransition();

  function handleToggle() {
    const next = !checked;
    setChecked(next); // optimistic update

    startTransition(async () => {
      const result = await toggleGuideItem(item.id, next);
      if (result.error) {
        setChecked(!next); // roll back on error
      }
    });
  }

  return (
    <div
      className={[
        "rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-opacity duration-200",
        checked ? "opacity-60" : "opacity-100",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          type="button"
          onClick={handleToggle}
          disabled={isPending}
          aria-label={checked ? `Uncheck ${item.title}` : `Check ${item.title}`}
          aria-pressed={checked}
          className={[
            "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors duration-150",
            checked
              ? "border-[#7BAE8A] bg-[#7BAE8A]"
              : "border-[#E8E0D8] bg-white hover:border-[#7BAE8A]",
            isPending ? "cursor-wait" : "cursor-pointer",
          ].join(" ")}
        >
          {checked && (
            <svg
              viewBox="0 0 12 10"
              fill="none"
              className="h-3 w-3"
              aria-hidden="true"
            >
              <path
                d="M1 5l3.5 3.5L11 1"
                stroke="white"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p
            className={[
              "text-sm font-semibold transition-colors duration-200",
              checked
                ? "text-[#5C6D5F] line-through decoration-[#5C6D5F]"
                : "text-[#1A2E22]",
            ].join(" ")}
          >
            {item.title}
          </p>
          <p className="mt-1 text-sm text-[#5C6D5F]">{item.explanation}</p>
          <details className="mt-2 group">
            <summary className="cursor-pointer text-xs font-medium text-[#7BAE8A] hover:text-[#4A7A5C] list-none flex items-center gap-1">
              <span className="group-open:hidden">▸ Why this matters</span>
              <span className="hidden group-open:inline">▾ Why this matters</span>
            </summary>
            <p className="mt-2 text-xs text-[#5C6D5F] leading-relaxed">
              {item.whyItMatters}
            </p>
          </details>
          {item.proTip && (
            <div className="mt-3 rounded-xl bg-[#EBF4EE] px-3 py-2">
              <p className="text-xs text-[#2D6A4F]">
                <span className="font-semibold">Pro tip: </span>
                {item.proTip}
              </p>
            </div>
          )}
          {item.kinCareFeature && featureHrefs[item.kinCareFeature] && (
            <Link
              href={featureHrefs[item.kinCareFeature]}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#7BAE8A] hover:text-[#4A7A5C]"
            >
              Do this in KinCare →
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
