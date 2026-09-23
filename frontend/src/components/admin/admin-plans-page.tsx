'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetAdminPlansQuery, useUpdateAdminPlanMutation } from '@/store/api/platformContentApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { AdminPlan, PlanLimits } from '@/types/platform-content';
import { AdminShell } from './admin-shell';

const MB = 1024 * 1024;

const LIMIT_FIELDS: { key: keyof PlanLimits; label: string; hint: string; unit?: 'MB' }[] = [
  { key: 'maxProfiles', label: 'Care profiles', hint: 'How many profiles the account may create.' },
  { key: 'maxCircleMembersPerProfile', label: 'Circle members', hint: 'Per profile. Pending invites count.' },
  { key: 'maxMedicationsPerProfile', label: 'Medications', hint: 'Per profile.' },
  { key: 'maxUpcomingAppointments', label: 'Upcoming appointments', hint: 'Per profile.' },
  { key: 'vitalsHistoryDays', label: 'Vitals history', hint: 'Days of history retained in views.' },
  { key: 'storageBytes', label: 'Storage', hint: 'Shared across all the account’s profiles.', unit: 'MB' },
  { key: 'aiMonthlyMessages', label: 'AI messages / month', hint: '0 means the plan includes no AI at all.' },
];

const inputClass =
  'w-full rounded-lg border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20 disabled:opacity-60';

/**
 * A limit field with an explicit "Unlimited" toggle.
 *
 * `null` (unlimited) and `0` (none allowed) are genuinely different values, and a bare number
 * input cannot express the difference — leaving the box empty would be ambiguous. The
 * checkbox makes the choice explicit.
 */
function LimitInput({
  field,
  value,
  disabled,
  onChange,
}: {
  field: (typeof LIMIT_FIELDS)[number];
  value: number | null;
  disabled: boolean;
  onChange: (next: number | null) => void;
}) {
  const displayed = value === null ? '' : field.unit === 'MB' ? Math.round(value / MB) : value;

  return (
    <div className="rounded-lg border border-[#E8E0D8] bg-[#FBFAF8] p-3">
      <p className="text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">{field.label}</p>
      <p className="mt-0.5 text-xs text-[#5C6D5F]">{field.hint}</p>

      <div className="mt-2 flex items-center gap-2">
        <input
          type="number"
          min={0}
          value={displayed}
          disabled={disabled || value === null}
          onChange={(event) => {
            const parsed = Number(event.target.value);
            if (!Number.isFinite(parsed)) return;
            onChange(field.unit === 'MB' ? Math.round(parsed * MB) : parsed);
          }}
          className={`${inputClass} w-24`}
        />
        {field.unit ? <span className="text-xs text-[#8A9A8D]">{field.unit}</span> : null}

        <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-[#5C6D5F]">
          <input
            type="checkbox"
            disabled={disabled}
            checked={value === null}
            onChange={(event) => onChange(event.target.checked ? null : field.unit === 'MB' ? 1024 * MB : 10)}
            className="h-3.5 w-3.5 accent-[#3B6B4E]"
          />
          Unlimited
        </label>
      </div>
    </div>
  );
}

function PlanCard({ plan, canEdit }: { plan: AdminPlan; canEdit: boolean }) {
  const [updatePlan, { isLoading }] = useUpdateAdminPlanMutation();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(plan);

  useEffect(() => setDraft(plan), [plan]);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(plan);

  const save = async () => {
    try {
      await updatePlan({
        key: plan.key,
        name: draft.name,
        tagline: draft.tagline,
        monthlyPrice: draft.monthlyPrice,
        annualPrice: draft.annualPrice,
        annualTotal: draft.annualTotal,
        highlighted: draft.highlighted,
        badge: draft.badge,
        features: draft.features,
        limits: draft.limits,
        isPublic: draft.isPublic,
      }).unwrap();
      toast.success(`${plan.name} updated.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'Could not save the plan.'));
    }
  };

  return (
    <article className="rounded-xl border border-[#E8E0D8] bg-white">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-start justify-between gap-3 p-4 text-left">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-medium text-[#1A2E22]">{plan.name}</p>
            {plan.highlighted ? (
              <span className="rounded-full bg-[#EBF4EE] px-2 py-0.5 text-xs font-bold text-[#315C42]">{plan.badge ?? 'Highlighted'}</span>
            ) : null}
            {!plan.isPublic ? (
              <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Hidden</span>
            ) : null}
          </div>
          <p className="mt-0.5 text-sm text-[#5C6D5F]">{plan.tagline}</p>
          <p className="mt-1 text-xs text-[#8A9A8D]">
            ${plan.monthlyPrice.toFixed(2)}/mo · ${plan.annualPrice.toFixed(2)}/mo billed annually
          </p>
        </div>
        <span className={`text-xs text-[#8A9A8D] transition-transform ${open ? 'rotate-180' : ''}`}>v</span>
      </button>

      {open ? (
        <div className="border-t border-[#E8E0D8] p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Name</span>
              <input value={draft.name} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, name: e.target.value })} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Tagline</span>
              <input value={draft.tagline} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, tagline: e.target.value })} className={inputClass} />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Monthly price</span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={draft.monthlyPrice}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, monthlyPrice: Number(e.target.value) })}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Annual price / month</span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={draft.annualPrice}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, annualPrice: Number(e.target.value) })}
                className={inputClass}
              />
            </label>
          </div>

          <p className="mt-3 rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-2.5 text-sm text-[#9b6a18]">
            Prices here drive the pricing page only. Stripe charges what its own price IDs say — change both together.
          </p>

          <p className="mb-2 mt-5 text-xs font-bold uppercase tracking-[0.12em] text-[#8A9A8D]">Enforced limits</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {LIMIT_FIELDS.map((field) => (
              <LimitInput
                key={field.key}
                field={field}
                value={draft.limits[field.key]}
                disabled={!canEdit}
                onChange={(next) => setDraft({ ...draft, limits: { ...draft.limits, [field.key]: next } })}
              />
            ))}
          </div>

          <label className="mt-4 block">
            <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">
              Pricing page bullets (one per line)
            </span>
            <textarea
              rows={8}
              value={draft.features.join('\n')}
              disabled={!canEdit}
              onChange={(e) => setDraft({ ...draft, features: e.target.value.split('\n') })}
              className={`${inputClass} font-mono text-xs`}
            />
            <span className="mt-1 block text-xs text-[#8A9A8D]">
              These are display copy. The numbers above are what the app actually enforces — keep them in step.
            </span>
          </label>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-[#5C6D5F]">
              <input
                type="checkbox"
                checked={draft.isPublic}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, isPublic: e.target.checked })}
                className="h-4 w-4 accent-[#3B6B4E]"
              />
              Show on the public pricing page
            </label>
            <label className="flex cursor-pointer items-center gap-2 text-sm text-[#5C6D5F]">
              <input
                type="checkbox"
                checked={draft.highlighted}
                disabled={!canEdit}
                onChange={(e) => setDraft({ ...draft, highlighted: e.target.checked })}
                className="h-4 w-4 accent-[#3B6B4E]"
              />
              Highlight this plan
            </label>
          </div>

          {canEdit ? (
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                disabled={!isDirty || isLoading}
                onClick={() => void save()}
                className="rounded-full bg-[#3B6B4E] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#315C42] disabled:opacity-40"
              >
                {isLoading ? 'Saving...' : 'Save plan'}
              </button>
              <button
                type="button"
                disabled={!isDirty || isLoading}
                onClick={() => setDraft(plan)}
                className="rounded-full border border-[#E8E0D8] bg-white px-5 py-2 text-xs font-bold text-[#5C6D5F] disabled:opacity-40"
              >
                Discard changes
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export function AdminPlansPageClient() {
  const admin = useAppSelector(selectAdminSession);
  const { data, error, isLoading } = useGetAdminPlansQuery();
  const canEdit = Boolean(admin?.permissions.includes('subscriptions.write'));

  return (
    <AdminShell requiredPermission="subscriptions.read">
      <main className="pb-16 pt-8">
        <div className="mx-auto w-full max-w-4xl px-4 sm:px-6">
          <div className="mb-6">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Plans and limits
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              The numbers here are enforced when a user creates a profile, invites someone, adds a medication, or uploads a file.
            </p>
          </div>

          {error ? (
            <div className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-5 py-3 text-sm text-[#7a3d32]">
              {getApiErrorMessage(error)}
            </div>
          ) : null}

          {isLoading ? <p className="text-sm text-[#5C6D5F]">Loading plans...</p> : null}

          <div className="space-y-2">
            {(data?.plans ?? []).map((plan) => (
              <PlanCard key={plan.key} plan={plan} canEdit={canEdit} />
            ))}
          </div>
        </div>
      </main>
    </AdminShell>
  );
}
