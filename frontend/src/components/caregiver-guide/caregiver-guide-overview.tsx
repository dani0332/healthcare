'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { caregiverGuideOverviewData, type CaregiverGuideSection, type CaregiverGuideSectionIcon, type CaregiverQuickResource } from './caregiver-guide-overview-data';
import {
  useGetCaregiverGuideContentQuery,
  useGetCaregiverGuideProgressQuery,
  useUpdateCaregiverGuideProgressMutation,
} from '@/store/api/caregiverGuideApi';
import { messageRoutes } from '@/lib/routes';
import type { CaregiverGuideResource, CaregiverGuideResourceCategory } from '@/types/caregiver-guide';

const featureHrefs: Record<string, string> = {
  medications: '/medications',
  documents: '/documents',
  'qr-card': '/qr-card',
  circle: '/circle',
};

function GuideIcon({ type, className = 'h-7 w-7' }: { type: CaregiverGuideSectionIcon | CaregiverQuickResource['icon'] | 'reminder' | 'help'; className?: string }) {
  const common = `${className}`;

  if (type === 'heart') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4.5 12.2C2.3 7.8 7.4 4.4 10.4 7.5L12 9.1l1.6-1.6c3-3.1 8.1.3 5.9 4.7C17.9 15.6 12 19.5 12 19.5s-5.9-3.9-7.5-7.3Z" /></svg>;
  }

  if (type === 'medications') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M10.2 20.1a5 5 0 0 1-7.1-7.1l7.8-7.8a5 5 0 0 1 7.1 7.1l-7.8 7.8Z" /><path d="m8.8 7.3 7.9 7.9" strokeLinecap="round" /></svg>;
  }

  if (type === 'health') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M3 12h4l2-5 4 10 2-5h6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }

  if (type === 'memory') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M9 4a3 3 0 0 0-3 3v.5A3.5 3.5 0 0 0 4 11a3.5 3.5 0 0 0 2 3.2V15a3 3 0 0 0 3 3M15 4a3 3 0 0 1 3 3v.5a3.5 3.5 0 0 1 2 3.5 3.5 3.5 0 0 1-2 3.2V15a3 3 0 0 1-3 3M12 5v14" strokeLinecap="round" /></svg>;
  }

  if (type === 'mobility') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><circle cx="13" cy="4.5" r="2" /><path d="m12 7-2.5 4.2 3 2.8-1.8 6M13 14l4 2.5M10 11l-4 2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }

  if (type === 'nutrition') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M7 3v8M4 3v8M10 3v8M4 11h6M7 11v10" strokeLinecap="round" /><path d="M16 3c2.2 1.9 3.5 4.4 3.5 7.2V21M15 13h5" strokeLinecap="round" /></svg>;
  }

  if (type === 'sleep') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M18.5 16.5A8 8 0 0 1 7.5 5.5 7.3 7.3 0 1 0 18.5 16.5Z" /></svg>;
  }

  if (type === 'communication') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M5 6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6A2.5 2.5 0 0 1 16.5 15H10l-4 4v-4.2A2.5 2.5 0 0 1 5 12.5v-6Z" /><path d="M8 9h.01M12 9h.01M16 9h.01" strokeLinecap="round" /></svg>;
  }

  if (type === 'emergency') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z" /><path d="M9 12h6M12 9v6" strokeLinecap="round" /></svg>;
  }

  if (type === 'pdf' || type === 'documents' || type === 'getting-started' || type === 'resources') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M7 20h10a2 2 0 0 0 2-2V9l-5-5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2Z" /><path d="M14 4v5h5M8 13h8M8 16h5" strokeLinecap="round" /></svg>;
  }

  if (type === 'phone' || type === 'help') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M5 12a7 7 0 0 1 14 0v4a3 3 0 0 1-3 3h-2M5 12v4a2 2 0 0 0 2 2h1v-6H5Zm14 0h-3v6h1a2 2 0 0 0 2-2v-4Z" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }

  if (type === 'support' || type === 'self-care') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><circle cx="12" cy="8" r="3.5" /><path d="M5 20c1.2-4 4-6 7-6s5.8 2 7 6" strokeLinecap="round" /></svg>;
  }

  if (type === 'reminder') {
    return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M12 3 5 6v5c0 4.5 3 8 7 10 4-2 7-5.5 7-10V6l-7-3Z" /><path d="m9 12 2 2 4-5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  }

  return <svg className={common} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M5 12h14M12 5v14" strokeLinecap="round" /></svg>;
}

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg className={`h-5 w-5 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function QuickResourceCard({ resource }: { resource: CaregiverQuickResource }) {
  return (
    <button type="button" className="flex min-h-[72px] items-center gap-4 rounded-lg border border-[#DCE8E0] bg-white px-4 text-left transition hover:border-[#28A65A] hover:bg-[#FCFEFD]">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md bg-[#EEF8F1] text-[#28A65A]">
        <GuideIcon type={resource.icon} className="h-6 w-6" />
      </span>
      <span>
        <span className="block text-sm font-bold text-[#1A2E22]">{resource.title}</span>
        <span className="mt-1 block text-sm text-[#8A9590]">{resource.description}</span>
      </span>
    </button>
  );
}

const lockedGuideIcons: CaregiverGuideSectionIcon[] = [
  ...caregiverGuideOverviewData.sections.map((section) => section.icon),
  'emergency',
  'emergency',
  'communication',
  'documents',
  'self-care',
];

const resourceCategoryOrder: Array<{ id: CaregiverGuideResourceCategory; label: string }> = [
  { id: 'government', label: 'Government & Official' },
  { id: 'eldercare', label: 'Eldercare' },
  { id: 'legal_financial', label: 'Legal & Financial' },
  { id: 'policy', label: 'Policy & Guidance' },
];

function HelpfulResourceCard({ resource }: { resource: CaregiverGuideResource }) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-xl border border-[#DCE8E0] bg-white p-5 transition hover:border-[#28A65A] hover:bg-[#FCFEFD]"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-bold text-[#1A2E22]">{resource.name}</p>
        <span className="shrink-0 text-xs font-medium text-[#3B6B4E]">Open</span>
      </div>
      <p className="mt-2 text-sm text-[#5C6D5F]">{resource.description}</p>
      <div className="mt-4 rounded-lg bg-[#EEF8F1] px-3 py-2 text-xs leading-5 text-[#3B6B4E]">
        <span className="font-semibold text-[#1A2E22]">When to use: </span>
        {resource.whenToUse}
      </div>
    </a>
  );
}

/**
 * How to judge an outside resource.
 *
 * Carried over from the previous version of the guide. It is the one piece of content that
 * is about the links rather than the care, and it is why the resource list below can be
 * published at all: the guidance to check who published something, when, and what it is
 * selling is what makes an external directory responsible rather than an endorsement.
 */
const EVALUATION_GUIDANCE = [
  {
    label: 'Who published it?',
    text: 'Prefer government agencies (.gov), established nonprofits, and academic medical centers.',
  },
  {
    label: 'When was it updated?',
    text: 'Medicare rules and medical guidelines change frequently. Prefer resources updated within the last 24 months.',
  },
  {
    label: 'Does it cite sources?',
    text: 'Credible resources cite their underlying data, studies, or official regulations.',
  },
  {
    label: 'Does it sell something?',
    text: 'Resources that lead to product purchases should be evaluated with extra skepticism.',
  },
  {
    label: 'Is it specific to your state?',
    text: 'Many programs — Medicaid, legal requirements, available services — vary significantly by state.',
  },
] as const;

function EvaluationGuidanceCard() {
  return (
    <section className="mt-6 rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-bold text-[#1A2E22]">How to evaluate caregivers, services, and resources</h2>
      <p className="mt-1 text-sm text-[#789087]">
        Apply the same five questions to an agency, an in-home carer, or a page you found online.
      </p>
      <div className="mt-5 space-y-3">
        {EVALUATION_GUIDANCE.map(({ label, text }) => (
          <div key={label} className="flex gap-3">
            <span className="mt-0.5 shrink-0 font-bold text-[#0B8738]" aria-hidden>
              ✓
            </span>
            <p className="text-sm leading-6 text-[#5C6D5F]">
              <span className="font-semibold text-[#1A2E22]">{label}</span> {text}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function DisclaimerCard() {
  return (
    <section className="mt-6 rounded-xl border border-[#DCE8E0] bg-[#FBFDFC] px-5 py-5 sm:px-6">
      <h2 className="text-base font-bold text-[#1A2E22]">Important</h2>
      <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
        The information on this page is for general educational purposes only and does not constitute legal, medical, or
        financial advice. Consult a qualified professional before making decisions that affect your loved one&apos;s
        health, finances, or legal affairs. External links are provided for convenience — Welluna does not control or
        endorse linked content.
      </p>
    </section>
  );
}

export function CaregiverGuideOverview() {
  const [openSectionId, setOpenSectionId] = useState<string | null>(null);
  const [reminderDismissed, setReminderDismissed] = useState(false);
  const { data: legacyContent } = useGetCaregiverGuideContentQuery();

  // Ticking steps off was the one piece of real functionality the previous version of this
  // page had and this one did not: the guide looked complete, but a caregiver who worked
  // through it had nowhere to record that, and the saved progress already in their account
  // was no longer shown anywhere.
  const { data: progress } = useGetCaregiverGuideProgressQuery();
  const [updateProgress] = useUpdateCaregiverGuideProgressMutation();
  const [completedItems, setCompletedItems] = useState<string[]>([]);

  useEffect(() => {
    if (progress?.completedItems) setCompletedItems(progress.completedItems);
  }, [progress?.completedItems]);

  const completedSet = useMemo(() => new Set(completedItems), [completedItems]);

  async function toggleCompleted(itemId: string, next: boolean) {
    const optimistic = next
      ? Array.from(new Set([...completedItems, itemId]))
      : completedItems.filter((value) => value !== itemId);

    // Applied before the request so the checkbox responds to the press, and rolled back to
    // the server's last known state if the save fails.
    setCompletedItems(optimistic);

    try {
      const saved = await updateProgress(optimistic).unwrap();
      setCompletedItems(saved.completedItems);
    } catch {
      setCompletedItems(progress?.completedItems ?? []);
      toast.error('We could not save that step. Please try again.');
    }
  }
  const legacyItems = legacyContent?.checklistCategories.flatMap((category) => category.items) ?? [];
  const sections: CaregiverGuideSection[] = legacyItems.length
    ? legacyItems.map((legacyItem, index) => {
        const fallbackSection = caregiverGuideOverviewData.sections[index];
        return {
          ...(fallbackSection ?? {
            id: legacyItem.id,
            title: legacyItem.title,
            description: legacyItem.explanation,
            icon: lockedGuideIcons[index] ?? 'resources',
            content: [],
            proTip: [],
          }),
          id: legacyItem.id,
          title: legacyItem.title,
          description: legacyItem.explanation,
          content: [legacyItem.whyItMatters],
          proTip: legacyItem.proTip ? [legacyItem.proTip] : [],
          kinCareFeature: legacyItem.kinCareFeature,
        };
      })
    : [...caregiverGuideOverviewData.sections];

  // Counted over the steps on screen, not over everything ever saved: a completed id for a
  // step no longer in the guide must not push the bar past full.
  const completedCount = sections.filter((section) => completedSet.has(section.id)).length;
  const progressPercent = sections.length ? Math.round((completedCount / sections.length) * 100) : 0;

  return (
    <section className="w-full pb-10 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <h1 className="text-[32px] font-semibold leading-tight tracking-[-0.02em] text-[#1A2E22] sm:text-[36px]">Caregiver Starter Guide</h1>
      <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
        Practical first steps and trusted resources for new caregivers
      </p>

      {sections.length ? (
        <section className="mt-7 rounded-xl border border-[#DCE8E0] bg-white px-5 py-5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#1A2E22]">Your progress</h2>
            <p className="text-sm font-semibold text-[#0B8738]">
              {completedCount} of {sections.length} steps done
            </p>
          </div>
          <div
            className="mt-3 h-2 overflow-hidden rounded-full bg-[#EEF8F1]"
            role="progressbar"
            aria-valuenow={completedCount}
            aria-valuemin={0}
            aria-valuemax={sections.length}
            aria-label="Caregiver guide progress"
          >
            <div className="h-2 rounded-full bg-[#0B8738] transition-all" style={{ width: `${progressPercent}%` }} />
          </div>
          <p className="mt-3 text-sm text-[#789087]">
            Tick a step once you have done it. Progress is saved to your account.
          </p>
        </section>
      ) : null}

      <div className="mt-6 overflow-hidden rounded-xl border border-[#DCE8E0] bg-white">
        {sections.map((section) => {
          const open = openSectionId === section.id;
          return (
            <div key={section.id} className="border-b border-[#DCE8E0] last:border-b-0">
              <div className="flex min-h-[86px] items-center gap-4 px-5 pt-4 sm:px-6">
                <label className="flex shrink-0 cursor-pointer items-center" title="Mark this step done">
                  <input
                    type="checkbox"
                    checked={completedSet.has(section.id)}
                    onChange={(event) => void toggleCompleted(section.id, event.target.checked)}
                    className="h-5 w-5 rounded border-[#9AB8A5] text-[#0B8738] focus:ring-[#0B8738]"
                  />
                  <span className="sr-only">Mark &ldquo;{section.title}&rdquo; as done</span>
                </label>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenSectionId(open ? null : section.id)}
                  className="-mx-2 flex min-w-0 flex-1 items-center gap-4 rounded-lg px-2 py-2 text-left transition hover:bg-[#FCFEFD]"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#EEF8F1] text-[#28A65A]">
                    <GuideIcon type={section.icon} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-base font-bold ${completedSet.has(section.id) ? 'text-[#8A9590] line-through' : 'text-[#1A2E22]'}`}
                    >
                      {section.title}
                    </span>
                    <span className="mt-1 block text-sm text-[#8A9590]">{section.description}</span>
                  </span>
                  <span className="shrink-0 text-[#1A2E22]">
                    <ChevronDown open={open} />
                  </span>
                </button>
              </div>
              <div className={`grid transition-[grid-template-rows] duration-300 ease-in-out ${open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
                <div className="overflow-hidden">
                  <div className={`bg-[#FCFEFD] pl-[80px] pr-5 transition-all duration-300 ease-in-out sm:ml-[110px] sm:mr-5 sm:px-0 ${open ? 'pb-3 opacity-100' : 'pb-0 opacity-0'}`}>
                      {section.content.map((item) => (
                        <p className="list-disc space-y-2 text-sm leading-6 text-[#8A9590] pl-1" key={item}>{item}</p>
                      ))}
                  </div>
                </div>
              </div>
              <div className="bg-[#FCFEFD] pb-5 pl-[80px] pr-5 sm:ml-[110px] sm:mr-5 sm:pl-0 sm:pr-0">
                    {section.proTip.map((item) => {
                      const tip = item.replace(/^Pro tip:\s*/i, '');
                      return (
                        <p className="block rounded-lg bg-[#EEF8F1] px-3 py-2 text-xs font-normal leading-6 text-[#3B6B4E]" key={item}>
                          <span className="font-semibold">Pro tip: </span>{tip}
                        </p>
                      );
                    })}
                {section.kinCareFeature && featureHrefs[section.kinCareFeature] ? (
                  <Link
                    href={featureHrefs[section.kinCareFeature]}
                    className="mt-2 inline-flex pl-1 text-sm font-medium text-[#0C8A3D] hover:underline"
                  >
                    Do this in Welluna
                  </Link>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {legacyContent?.resources?.length ? (
        <section className="mt-6 rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
          <h2 className="text-2xl font-semibold tracking-[-0.01em] text-[#1A2E22]">Helpful Resources</h2>
          <p className="mt-2 text-sm text-[#5C6D5F]">Curated links to trusted organizations. All links open in a new tab.</p>

          <div className="mt-7 space-y-7">
            {resourceCategoryOrder.map((category) => {
              const resources = legacyContent.resources.filter((resource) => resource.category === category.id);
              if (!resources.length) {
                return null;
              }

              return (
                <div key={category.id}>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.08em] text-[#3B6B4E]">
                    {legacyContent.resourceCategoryLabels[category.id] ?? category.label}
                  </h3>
                  <div className="space-y-3">
                    {resources.map((resource) => (
                      <HelpfulResourceCard key={resource.id} resource={resource} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="mt-6 rounded-xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#EEF8F1] text-[#28A65A]">
            <GuideIcon type="documents" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#1A2E22]">{caregiverGuideOverviewData.medication.name}</h2>
            <p className="mt-1 text-sm text-[#8A9590]">{caregiverGuideOverviewData.medication.dose}</p>
          </div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {caregiverGuideOverviewData.quickResources.map((resource) => (
            <QuickResourceCard key={resource.id} resource={resource} />
          ))}
        </div>
      </section>

      {reminderDismissed ? null : (
        <section className="mt-6 flex items-start gap-4 rounded-xl bg-[#EEF8F1] px-5 py-5 text-[#1A2E22] sm:px-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/70 text-[#28A65A]">
            <GuideIcon type="reminder" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold">Important reminder</h2>
            <p className="mt-1 text-sm text-[#8A9590]">
              This guide is for informational purposes only and does not replace professional medical advice. Always
              consult your care team for medical guidance.
            </p>
          </div>
          <button
            type="button"
            aria-label="Dismiss reminder"
            onClick={() => setReminderDismissed(true)}
            className="shrink-0 text-2xl leading-none text-[#5C6D5F] transition hover:text-[#1A2E22]"
          >
            ×
          </button>
        </section>
      )}

      <EvaluationGuidanceCard />
      <DisclaimerCard />

      <section className="mt-6 flex flex-col gap-5 rounded-xl border border-[#DCE8E0] bg-white p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="flex items-center gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#EEF8F1] text-[#28A65A]">
            <GuideIcon type="help" />
          </span>
          <div>
            <h2 className="text-base font-bold text-[#1A2E22]">Still need help?</h2>
            <p className="mt-1 text-sm text-[#8A9590]">Our care support team is here to help you every step of the way.</p>
          </div>
        </div>
        <Link
          href={messageRoutes.list}
          className="inline-flex h-12 w-full items-center justify-center rounded-lg border border-[#28A65A] bg-white px-8 text-sm font-bold text-[#078834] transition hover:bg-[#F6FAF7] sm:w-auto"
        >
          Contact Care Support
        </Link>
      </section>
    </section>
  );
}
