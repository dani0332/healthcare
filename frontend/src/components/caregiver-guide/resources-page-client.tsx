'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ChecklistItemCard } from './checklist-item-card';
import {
  useGetCaregiverGuideContentQuery,
  useGetCaregiverGuideProgressQuery,
  useUpdateCaregiverGuideProgressMutation,
} from '@/store/api/caregiverGuideApi';
import type {
  CaregiverGuideChecklistCategory,
  CaregiverGuideResource,
  CaregiverGuideResourceCategory,
} from '@/types/caregiver-guide';

function ChecklistCategorySection({
  category,
  completedSet,
  onToggle,
}: {
  category: CaregiverGuideChecklistCategory;
  completedSet: Set<string>;
  onToggle: (itemId: string, next: boolean) => Promise<boolean>;
}) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-2xl">{category.icon}</span>
        <div>
          <h2 className="font-display text-lg text-[#1A2E22]">{category.title}</h2>
          <p className="text-xs text-[#5C6D5F]">{category.description}</p>
        </div>
      </div>
      <div className="space-y-3">
        {category.items.map((item) => (
          <ChecklistItemCard
            key={item.id}
            item={item}
            initialChecked={completedSet.has(item.id)}
            onToggle={onToggle}
          />
        ))}
      </div>
    </section>
  );
}

function ResourceCard({ resource }: { resource: CaregiverGuideResource }) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all hover:border-[#3B6B4E] hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-[#1A2E22]">{resource.name}</p>
        <span className="shrink-0 text-xs text-[#5C6D5F]">Open</span>
      </div>
      <p className="mt-1 text-sm text-[#5C6D5F]">{resource.description}</p>
      <div className="mt-3 rounded-xl bg-[#F3EEE8] px-3 py-2">
        <p className="text-xs text-[#5C6D5F]">
          <span className="font-medium text-[#1A2E22]">When to use:</span> {resource.whenToUse}
        </p>
      </div>
    </a>
  );
}

export function ResourcesPageClient() {
  const { data: content, isLoading: isContentLoading, isError: isContentError } = useGetCaregiverGuideContentQuery();
  const { data: progress, isLoading: isProgressLoading, isError: isProgressError } = useGetCaregiverGuideProgressQuery();
  const [updateProgress] = useUpdateCaregiverGuideProgressMutation();
  const [completedItems, setCompletedItems] = useState<string[]>([]);

  useEffect(() => {
    if (progress?.completedItems) {
      setCompletedItems(progress.completedItems);
    }
  }, [progress?.completedItems]);

  const completedSet = useMemo(() => new Set(completedItems), [completedItems]);
  const resourcesByCategory = useMemo(() => {
    return (content?.resources ?? []).reduce<Record<CaregiverGuideResourceCategory, CaregiverGuideResource[]>>(
      (acc, resource) => {
        acc[resource.category] = [...(acc[resource.category] ?? []), resource];
        return acc;
      },
      {
        government: [],
        eldercare: [],
        legal_financial: [],
        policy: [],
      },
    );
  }, [content?.resources]);

  const handleToggle = async (itemId: string, next: boolean) => {
    const optimistic = next
      ? Array.from(new Set([...completedItems, itemId]))
      : completedItems.filter((value) => value !== itemId);

    setCompletedItems(optimistic);

    try {
      const saved = await updateProgress(optimistic).unwrap();
      setCompletedItems(saved.completedItems);
      return true;
    } catch {
      setCompletedItems(progress?.completedItems ?? []);
      toast.error('We could not save that checklist update. Please try again.');
      return false;
    }
  };

  if (isContentLoading || isProgressLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading caregiver guide...
      </section>
    );
  }

  if (isContentError || isProgressError || !content) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#7a3d32] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        We could not load the caregiver guide right now. Please refresh and try again.
      </section>
    );
  }

  const categoryOrder: CaregiverGuideResourceCategory[] = ['government', 'eldercare', 'legal_financial', 'policy'];

  return (
    <main className="space-y-10 rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
      <div>
        <h1 className="font-display text-2xl text-[#1A2E22]">Caregiver Starter Guide</h1>
        <p className="mt-2 text-sm text-[#5C6D5F]">
          Practical first steps and trusted resources for new caregivers. {content.totalItems} actions across 5 categories.
        </p>
      </div>

      <div className="rounded-2xl border border-[#E8E0D8] bg-[#faf7f3] px-5 py-4">
        <p className="text-xs leading-relaxed text-[#5C6D5F]">
          <span className="font-semibold text-[#1A2E22]">Important:</span> The information on this page is for general
          educational purposes only and does not constitute legal, medical, or financial advice. Consult a qualified
          professional before making decisions that affect your loved one&apos;s health, finances, or legal affairs.
          External links are provided for convenience - Welluna does not control or endorse linked content.
        </p>
      </div>

      <div>
        <h2 className="mb-6 font-display text-xl text-[#1A2E22]">Essential First Steps</h2>
        <div className="space-y-8">
          {content.checklistCategories.map((category) => (
            <ChecklistCategorySection
              key={category.id}
              category={category}
              completedSet={completedSet}
              onToggle={handleToggle}
            />
          ))}
        </div>
      </div>

      <div>
        <h2 className="mb-2 font-display text-xl text-[#1A2E22]">Helpful Resources</h2>
        <p className="mb-6 text-sm text-[#5C6D5F]">Curated links to trusted organizations. All links open in a new tab.</p>

        <div className="space-y-8">
          {categoryOrder.map((category) => {
            const items = resourcesByCategory[category];
            if (!items?.length) {
              return null;
            }

            return (
              <div key={category}>
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                  {content.resourceCategoryLabels[category]}
                </h3>
                <div className="space-y-3">
                  {items.map((resource) => (
                    <ResourceCard key={resource.id} resource={resource} />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-[#E8E0D8] bg-[#faf7f3] p-5">
        <h3 className="font-display text-base text-[#1A2E22]">How to Evaluate External Resources</h3>
        <div className="mt-3 space-y-2">
          {[
            { label: 'Who published it?', text: 'Prefer government agencies (.gov), established nonprofits, and academic medical centers.' },
            { label: 'When was it updated?', text: 'Medicare rules and medical guidelines change frequently. Prefer resources updated within the last 24 months.' },
            { label: 'Does it cite sources?', text: 'Credible resources cite their underlying data, studies, or official regulations.' },
            { label: 'Does it sell something?', text: 'Resources that lead to product purchases should be evaluated with extra skepticism.' },
            { label: 'Is it specific to your state?', text: 'Many programs - Medicaid, legal requirements, available services - vary significantly by state.' },
          ].map(({ label, text }) => (
            <div key={label} className="flex gap-2">
              <span className="mt-0.5 text-[#3B6B4E]" aria-hidden>
                ✓
              </span>
              <p className="text-sm text-[#5C6D5F]">
                <span className="font-medium text-[#1A2E22]">{label}</span> {text}
              </p>
            </div>
          ))}
        </div>
      </div>

      <p className="pb-4 text-center text-xs text-[#5C6D5F]">
        2026 Welluna, Inc. This guide is updated periodically. Always verify information with qualified
        professionals.
      </p>
    </main>
  );
}
