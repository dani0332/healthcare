'use client';

import Link from 'next/link';
import type { CaregiverGuideChecklistItem } from '@/types/caregiver-guide';

type Props = {
  item: CaregiverGuideChecklistItem;
  initialChecked: boolean;
  onToggle: (itemId: string, next: boolean) => Promise<boolean>;
};

const featureHrefs: Record<string, string> = {
  medications: '/medications',
  documents: '/documents',
  'qr-card': '/qr-card',
  circle: '/circle',
};

export function ChecklistItemCard({ item, initialChecked, onToggle }: Props) {
  const checked = initialChecked;

  const handleToggle = async () => {
    const next = !checked;
    await onToggle(item.id, next);
  };

  return (
    <div
      className={[
        'rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-opacity duration-200',
        checked ? 'opacity-60' : 'opacity-100',
      ].join(' ')}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={handleToggle}
          aria-label={checked ? `Uncheck ${item.title}` : `Check ${item.title}`}
          aria-pressed={checked}
          className={[
            'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors duration-150',
            checked ? 'border-[#7BAE8A] bg-[#7BAE8A]' : 'border-[#E8E0D8] bg-white hover:border-[#7BAE8A]',
          ].join(' ')}
        >
          {checked ? (
            <svg viewBox="0 0 12 10" fill="none" className="h-3 w-3" aria-hidden="true">
              <path d="M1 5l3.5 3.5L11 1" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ) : null}
        </button>

        <div className="min-w-0 flex-1">
          <p
            className={[
              'text-sm font-semibold transition-colors duration-200',
              checked ? 'text-[#5C6D5F] line-through decoration-[#5C6D5F]' : 'text-[#1A2E22]',
            ].join(' ')}
          >
            {item.title}
          </p>
          <p className="mt-1 text-sm text-[#5C6D5F]">{item.explanation}</p>
          <details className="group mt-2">
            <summary className="flex list-none items-center gap-1 cursor-pointer text-xs font-medium text-[#7BAE8A] hover:text-[#4A7A5C]">
              <span className="group-open:hidden">Show why this matters</span>
              <span className="hidden group-open:inline">Hide why this matters</span>
            </summary>
            <p className="mt-2 text-xs leading-relaxed text-[#5C6D5F]">{item.whyItMatters}</p>
          </details>
          {item.proTip ? (
            <div className="mt-3 rounded-xl bg-[#EBF4EE] px-3 py-2">
              <p className="text-xs text-[#2D6A4F]">
                <span className="font-semibold">Pro tip: </span>
                {item.proTip}
              </p>
            </div>
          ) : null}
          {item.kinCareFeature && featureHrefs[item.kinCareFeature] ? (
            <Link
              href={featureHrefs[item.kinCareFeature]}
              className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[#7BAE8A] hover:text-[#4A7A5C]"
            >
              Do this in WellunaCare
            </Link>
          ) : null}
        </div>
      </div>
    </div>
  );
}
