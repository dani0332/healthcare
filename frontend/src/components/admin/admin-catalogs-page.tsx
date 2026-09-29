'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import {
  useDeactivateFrequencyMutation,
  useGetFrequenciesQuery,
  useGetGuideDocumentsQuery,
  useGetPreventiveRulesQuery,
  useSaveGuideDocumentMutation,
  useUpsertFrequencyMutation,
  useUpsertPreventiveRuleMutation,
} from '@/store/api/platformContentApi';
import { useAppSelector } from '@/store/hooks';
import { selectAdminSession } from '@/store/slices/adminAuthSlice';
import type { MedicationFrequencyRow, PreventiveRuleRow } from '@/types/platform-content';
import { AdminShell } from './admin-shell';
import { ADMIN_CARD_CLASS, ADMIN_CONTENT_CLASS, ADMIN_INPUT_CLASS, ADMIN_PRIMARY_BUTTON_CLASS, ADMIN_SECONDARY_BUTTON_CLASS } from './admin-ui';
import { ThemedSelect, type ThemedSelectOption } from '../shared/themed-select';

const inputClass = ADMIN_INPUT_CLASS;

type Tab = 'frequencies' | 'rules' | 'guide';

const intervalUnitOptions: ThemedSelectOption<'' | 'day' | 'week' | 'month'>[] = [
  { value: '', label: '—' },
  { value: 'day', label: 'day(s)' },
  { value: 'week', label: 'week(s)' },
  { value: 'month', label: 'month(s)' },
];

const sexOptions: ThemedSelectOption<'' | 'female' | 'male'>[] = [
  { value: '', label: 'Everyone' },
  { value: 'female', label: 'Female' },
  { value: 'male', label: 'Male' },
];

function FrequencyRow({ row, canEdit }: { row: MedicationFrequencyRow; canEdit: boolean }) {
  const [upsert, { isLoading }] = useUpsertFrequencyMutation();
  const [deactivate] = useDeactivateFrequencyMutation();
  const [draft, setDraft] = useState(row);

  useEffect(() => setDraft(row), [row]);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(row);

  const save = async () => {
    try {
      await upsert({
        key: row.key,
        label: draft.label,
        times: draft.times,
        intervalUnit: draft.intervalUnit,
        intervalCount: draft.intervalCount,
        maxScheduleDays: draft.maxScheduleDays,
        schedulable: draft.schedulable,
        aliases: draft.aliases,
        isActive: draft.isActive,
      }).unwrap();
      toast.success(`${draft.label} saved.`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  };

  return (
    <div className={`${ADMIN_CARD_CLASS} p-4 ${row.isActive ? '' : 'bg-[#FBFAF8] opacity-75'}`}>
      <div className="flex flex-wrap items-center gap-2">
        <code className="font-mono text-xs text-[#8A9A8D]">{row.key}</code>
        {!row.isActive ? <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Inactive</span> : null}
        {!row.schedulable ? (
          <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Generates no doses</span>
        ) : null}
      </div>

      <div className="mt-2 grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Label</span>
          <input value={draft.label} disabled={!canEdit} onChange={(e) => setDraft({ ...draft, label: e.target.value })} className={`${inputClass} w-full`} />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Times (comma separated, HH:mm)</span>
          <input
            value={draft.times.join(', ')}
            disabled={!canEdit}
            onChange={(e) => setDraft({ ...draft, times: e.target.value.split(',').map((t) => t.trim()).filter(Boolean) })}
            className={`${inputClass} w-full font-mono`}
            placeholder="08:00, 20:00"
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Repeat every</span>
          <div className="flex gap-2">
            <input
              type="number"
              min={1}
              value={draft.intervalCount ?? ''}
              disabled={!canEdit || !draft.schedulable}
              onChange={(e) => setDraft({ ...draft, intervalCount: e.target.value ? Number(e.target.value) : null })}
              className={`${inputClass} w-20`}
            />
            <ThemedSelect
              ariaLabel="Repeat every unit"
              value={draft.intervalUnit ?? ''}
              options={intervalUnitOptions}
              disabled={!canEdit || !draft.schedulable}
              onChange={(value) => setDraft({ ...draft, intervalUnit: value || null })}
              variant="field"
              menuWidth={160}
              className="flex-1 border-[#E6EDEB] bg-white text-[#1E2E28]"
              chevronVariant="card"
            />
          </div>
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Max schedule days</span>
          <input
            type="number"
            min={1}
            value={draft.maxScheduleDays ?? ''}
            disabled={!canEdit || !draft.schedulable}
            onChange={(e) => setDraft({ ...draft, maxScheduleDays: e.target.value ? Number(e.target.value) : null })}
            className={`${inputClass} w-full`}
          />
        </label>
      </div>

      <label className="mt-2 block">
        <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">
          Aliases matched when importing (comma separated)
        </span>
        <input
          value={draft.aliases.join(', ')}
          disabled={!canEdit}
          onChange={(e) => setDraft({ ...draft, aliases: e.target.value.split(',').map((a) => a.trim()).filter(Boolean) })}
          className={`${inputClass} w-full`}
        />
      </label>

      {canEdit ? (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!isDirty || isLoading}
            onClick={() => void save()}
            className={`${ADMIN_PRIMARY_BUTTON_CLASS} text-xs`}
          >
            Save
          </button>
          {row.isActive ? (
            <button
              type="button"
              onClick={() => {
                if (!window.confirm(`Deactivate "${row.label}"? Medications already using it keep working.`)) return;
                void deactivate(row.key)
                  .unwrap()
                  .then(() => toast.success('Deactivated.'))
                  .catch((error) => toast.error(getApiErrorMessage(error)));
              }}
              className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
            >
              Deactivate
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function RuleRow({ row, canEdit }: { row: PreventiveRuleRow; canEdit: boolean }) {
  const [upsert, { isLoading }] = useUpsertPreventiveRuleMutation();
  const [draft, setDraft] = useState(row);

  useEffect(() => setDraft(row), [row]);
  const isDirty = JSON.stringify(draft) !== JSON.stringify(row);

  return (
    <div className={`${ADMIN_CARD_CLASS} p-4`}>
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium text-[#1A2E22]">{row.name}</p>
        <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">{row.source}</span>
        {!row.isActive ? <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Inactive</span> : null}
      </div>
      <p className="mt-1 text-sm text-[#5C6D5F]">{row.description}</p>

      <div className="mt-3 grid gap-2 sm:grid-cols-4">
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Every (months)</span>
          <input
            type="number"
            min={1}
            value={draft.frequencyMonths}
            disabled={!canEdit}
            onChange={(e) => setDraft({ ...draft, frequencyMonths: Number(e.target.value) })}
            className={`${inputClass} w-full`}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">From age</span>
          <input
            type="number"
            min={0}
            value={draft.minAge}
            disabled={!canEdit}
            onChange={(e) => setDraft({ ...draft, minAge: Number(e.target.value) })}
            className={`${inputClass} w-full`}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">To age</span>
          <input
            type="number"
            min={0}
            value={draft.maxAge ?? ''}
            disabled={!canEdit}
            placeholder="none"
            onChange={(e) => setDraft({ ...draft, maxAge: e.target.value ? Number(e.target.value) : null })}
            className={`${inputClass} w-full`}
          />
        </label>
        <label className="block">
          <span className="mb-1 block text-xs font-bold uppercase tracking-[0.1em] text-[#8A9A8D]">Applies to</span>
          <ThemedSelect
            ariaLabel="Applies to"
            value={draft.sex ?? ''}
            options={sexOptions}
            disabled={!canEdit}
            onChange={(value) => setDraft({ ...draft, sex: value || null })}
            variant="field"
            menuWidth={180}
            className="border-[#E6EDEB] bg-white text-[#1E2E28]"
            chevronVariant="card"
          />
        </label>
      </div>

      {canEdit ? (
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            disabled={!isDirty || isLoading}
            onClick={() => {
              void upsert({
                id: row.id,
                frequencyMonths: draft.frequencyMonths,
                minAge: draft.minAge,
                maxAge: draft.maxAge,
                sex: draft.sex,
                isActive: draft.isActive,
              })
                .unwrap()
                .then(() => toast.success('Rule updated.'))
                .catch((error) => toast.error(getApiErrorMessage(error)));
            }}
            className={`${ADMIN_PRIMARY_BUTTON_CLASS} text-xs`}
          >
            Save
          </button>
          <button
            type="button"
            disabled={isLoading}
            onClick={() => {
              void upsert({ id: row.id, isActive: !row.isActive })
                .unwrap()
                .then(() => toast.success(row.isActive ? 'Rule disabled.' : 'Rule enabled.'))
                .catch((error) => toast.error(getApiErrorMessage(error)));
            }}
            className={`${ADMIN_SECONDARY_BUTTON_CLASS} text-xs`}
          >
            {row.isActive ? 'Disable' : 'Enable'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function GuideEditor({ canEdit }: { canEdit: boolean }) {
  const { data, isLoading } = useGetGuideDocumentsQuery();
  const [saveDocument, { isLoading: isSaving }] = useSaveGuideDocumentMutation();
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!data) return;
    setDrafts(Object.fromEntries(data.documents.map((doc) => [doc.key, JSON.stringify(doc.content, null, 2)])));
  }, [data]);

  if (isLoading) return <p className="text-sm text-[#5C6D5F]">Loading guide...</p>;

  return (
    <div className="space-y-6">
      <p className="rounded-lg border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#5C6D5F]">
        The caregiver guide is a nested document, so it is edited as structured JSON. Invalid JSON is rejected before it is saved —
        a malformed document would break the Resources page for every user.
      </p>

      {(data?.documents ?? []).map((doc) => (
        <section key={doc.key}>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-bold text-[#1A2E22]">{doc.key === 'checklist' ? 'Checklist categories' : 'Resource links'}</h3>
            {doc.usesFallback ? (
              <span className="rounded-full bg-[#F3EEE8] px-2 py-0.5 text-xs font-bold text-[#8A9A8D]">Using built-in copy</span>
            ) : null}
            {doc.updatedByEmail ? <span className="text-xs text-[#8A9A8D]">last edited by {doc.updatedByEmail}</span> : null}
          </div>

          <textarea
            rows={14}
            value={drafts[doc.key] ?? ''}
            disabled={!canEdit}
            onChange={(e) => setDrafts({ ...drafts, [doc.key]: e.target.value })}
            className="w-full rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 font-mono text-xs text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20 disabled:opacity-60"
          />

          {canEdit ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                let parsed: unknown;
                try {
                  parsed = JSON.parse(drafts[doc.key] ?? '');
                } catch {
                  toast.error('That is not valid JSON. Fix it before saving.');
                  return;
                }

                if (!Array.isArray(parsed)) {
                  toast.error('The document must be a list.');
                  return;
                }

                void saveDocument({ key: doc.key, content: parsed })
                  .unwrap()
                  .then(() => toast.success('Guide saved.'))
                  .catch((error) => toast.error(getApiErrorMessage(error)));
              }}
              className={`${ADMIN_PRIMARY_BUTTON_CLASS} mt-2 text-xs`}
            >
              Save {doc.key}
            </button>
          ) : null}
        </section>
      ))}
    </div>
  );
}

export function AdminCatalogsPageClient() {
  const admin = useAppSelector(selectAdminSession);
  const [tab, setTab] = useState<Tab>('frequencies');

  const { data: frequencyData, isLoading: loadingFrequencies } = useGetFrequenciesQuery();
  const { data: ruleData, isLoading: loadingRules } = useGetPreventiveRulesQuery();

  const canEditCatalogs = Boolean(admin?.permissions.includes('catalogs.write'));
  // Screening ages and intervals are clinical recommendations, gated separately.
  const canEditClinical = Boolean(admin?.permissions.includes('settings.clinical'));

  const tabs: { key: Tab; label: string }[] = [
    { key: 'frequencies', label: 'Medication frequencies' },
    { key: 'rules', label: 'Preventive care rules' },
    { key: 'guide', label: 'Caregiver guide' },
  ];

  return (
    <AdminShell requiredPermission="catalogs.read">
      <main className="pb-16 pt-8">
        <div className={ADMIN_CONTENT_CLASS}>
          <div className="mb-5">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1A2E22]">
              Catalogs
            </h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">Option lists and reference content that used to live in the code.</p>
          </div>

          <div className="mb-5 flex min-w-0 flex-nowrap gap-1 overflow-x-auto border-b border-[#E8E0D8] [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {tabs.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setTab(item.key)}
                className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition ${
                  tab === item.key ? 'border-[#3B6B4E] text-[#315C42]' : 'border-transparent text-[#5C6D5F] hover:text-[#1A2E22]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'frequencies' ? (
            <div className="space-y-2">
              {loadingFrequencies ? <p className="text-sm text-[#5C6D5F]">Loading frequencies...</p> : null}
              {(frequencyData?.frequencies ?? []).map((row) => (
                <FrequencyRow key={row.key} row={row} canEdit={canEditCatalogs} />
              ))}
            </div>
          ) : null}

          {tab === 'rules' ? (
            <div className="space-y-2">
              {!canEditClinical ? (
                <p className="rounded-lg border border-[#E8B86D]/40 bg-[#FEF7E8] px-4 py-2.5 text-sm text-[#9b6a18]">
                  Screening ages and intervals are clinical recommendations. You can view them, but changing them needs the
                  &quot;Edit clinical thresholds&quot; permission.
                </p>
              ) : null}
              {loadingRules ? <p className="text-sm text-[#5C6D5F]">Loading rules...</p> : null}
              {(ruleData?.rules ?? []).map((row) => (
                <RuleRow key={row.id} row={row} canEdit={canEditClinical} />
              ))}
            </div>
          ) : null}

          {tab === 'guide' ? <GuideEditor canEdit={canEditCatalogs} /> : null}
        </div>
      </main>
    </AdminShell>
  );
}
