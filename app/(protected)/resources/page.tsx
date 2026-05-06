import { getGuideProgress } from '@/app/actions/guide-progress'
import { ChecklistItemCard } from '@/components/caregiver-guide/ChecklistItemCard'
import {
  CHECKLIST_CATEGORIES,
  CHECKLIST_TOTAL_ITEMS,
  RESOURCES,
  RESOURCE_CATEGORY_LABELS,
  type ChecklistCategory,
  type Resource,
} from '@/lib/caregiver-guide'

// ── Checklist Category Section ───────────────────────────
function ChecklistCategorySection({
  category,
  completedSet,
}: {
  category: ChecklistCategory
  completedSet: Set<string>
}) {
  return (
    <section>
      <div className="mb-4 flex items-center gap-3">
        <span className="text-2xl">{category.icon}</span>
        <div>
          <h2 className="font-display text-lg text-[#1A2E22]">
            {category.title}
          </h2>
          <p className="text-xs text-[#5C6D5F]">
            {category.description}
          </p>
        </div>
      </div>
      <div className="space-y-3">
        {category.items.map((item) => (
          <ChecklistItemCard
            key={item.id}
            item={item}
            initialChecked={completedSet.has(item.id)}
          />
        ))}
      </div>
    </section>
  )
}

// ── Resource Card ────────────────────────────────────────
function ResourceCard({ resource }: { resource: Resource }) {
  return (
    <a
      href={resource.url}
      target="_blank"
      rel="noopener noreferrer"
      className="block rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm transition-all hover:border-[#7BAE8A] hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-semibold text-[#1A2E22]">
          {resource.name}
        </p>
        <span className="shrink-0 text-xs text-[#5C6D5F]">
          ↗
        </span>
      </div>
      <p className="mt-1 text-sm text-[#5C6D5F]">
        {resource.description}
      </p>
      <div className="mt-3 rounded-xl bg-[#F3EEE8] px-3 py-2">
        <p className="text-xs text-[#5C6D5F]">
          <span className="font-medium text-[#1A2E22]">
            When to use:
          </span>{' '}
          {resource.whenToUse}
        </p>
      </div>
    </a>
  )
}

// ── Page ─────────────────────────────────────────────────
export default async function ResourcesPage() {
  const resourcesByCategory = Object.groupBy(
    RESOURCES,
    (r) => r.category
  )
  const completedItems = await getGuideProgress()
  const completedSet = new Set(completedItems)

  const categoryOrder = [
    'government',
    'eldercare',
    'legal_financial',
    'policy',
  ] as const

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
      <div className="mx-auto max-w-2xl space-y-10">

        {/* Header */}
        <div>
          <h1 className="font-display text-2xl text-[#1A2E22]">
            Caregiver Starter Guide
          </h1>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            Practical first steps and trusted resources for
            new caregivers. {CHECKLIST_TOTAL_ITEMS} actions
            across 5 categories.
          </p>
        </div>

        {/* Disclaimer */}
        <div className="rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4">
          <p className="text-xs text-[#5C6D5F] leading-relaxed">
            <span className="font-semibold text-[#1A2E22]">
              Important:
            </span>{' '}
            The information on this page is for general
            educational purposes only and does not constitute
            legal, medical, or financial advice. Consult a
            qualified professional before making decisions
            that affect your loved one's health, finances,
            or legal affairs. External links are provided
            for convenience — KinCare does not control or
            endorse linked content.
          </p>
        </div>

        {/* Section 1: Checklist */}
        <div>
          <h2 className="mb-6 font-display text-xl text-[#1A2E22]">
            Essential First Steps
          </h2>
          <div className="space-y-8">
            {CHECKLIST_CATEGORIES.map((category) => (
              <ChecklistCategorySection
                key={category.id}
                category={category}
                completedSet={completedSet}
              />
            ))}
          </div>
        </div>

        {/* Section 2: Resources */}
        <div>
          <h2 className="mb-2 font-display text-xl text-[#1A2E22]">
            Helpful Resources
          </h2>
          <p className="mb-6 text-sm text-[#5C6D5F]">
            Curated links to trusted organizations.
            All links open in a new tab.
          </p>

          <div className="space-y-8">
            {categoryOrder.map((cat) => {
              const items = resourcesByCategory[cat]
              if (!items?.length) return null
              return (
                <div key={cat}>
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#5C6D5F]">
                    {RESOURCE_CATEGORY_LABELS[cat]}
                  </h3>
                  <div className="space-y-3">
                    {items.map((resource) => (
                      <ResourceCard
                        key={resource.id}
                        resource={resource}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* How to evaluate resources */}
        <div className="rounded-2xl border border-[#E8E0D8] bg-white p-5">
          <h3 className="font-display text-base text-[#1A2E22]">
            How to Evaluate External Resources
          </h3>
          <div className="mt-3 space-y-2">
            {[
              { label: 'Who published it?', text: 'Prefer government agencies (.gov), established nonprofits, and academic medical centers.' },
              { label: 'When was it updated?', text: 'Medicare rules and medical guidelines change frequently. Prefer resources updated within the last 24 months.' },
              { label: 'Does it cite sources?', text: 'Credible resources cite their underlying data, studies, or official regulations.' },
              { label: 'Does it sell something?', text: 'Resources that lead to product purchases should be evaluated with extra skepticism.' },
              { label: 'Is it specific to your state?', text: 'Many programs — Medicaid, legal requirements, available services — vary significantly by state.' },
            ].map(({ label, text }) => (
              <div key={label} className="flex gap-2">
                <span className="mt-0.5 text-[#7BAE8A]">✓</span>
                <p className="text-sm text-[#5C6D5F]">
                  <span className="font-medium text-[#1A2E22]">
                    {label}
                  </span>{' '}
                  {text}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer disclaimer */}
        <p className="text-center text-xs text-[#5C6D5F] pb-4">
          © 2026 KinCare, Inc. This guide is updated
          periodically. Always verify information with
          qualified professionals.
        </p>

      </div>
    </main>
  )
}
