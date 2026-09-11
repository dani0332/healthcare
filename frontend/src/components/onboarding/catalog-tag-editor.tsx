'use client';

import { useDeferredValue, useId, useState } from 'react';
import { toast } from 'sonner';
import {
  useCreateAllergyMutation,
  useCreateMedicalConditionMutation,
  useSearchAllergiesQuery,
  useSearchMedicalConditionsQuery,
} from '@/store/api/healthCatalogApi';

type CatalogType = 'medical-condition' | 'allergy';

type Props = {
  catalogType: CatalogType;
  label: string;
  placeholder: string;
  tags: string[];
  onChange: (tags: string[]) => void;
};

function normalize(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function CatalogTagEditor({ catalogType, label, placeholder, tags, onChange }: Props) {
  const listboxId = useId();
  const [draft, setDraft] = useState('');
  const [open, setOpen] = useState(false);
  const deferredDraft = useDeferredValue(draft.trim());
  const conditionSearch = useSearchMedicalConditionsQuery(deferredDraft, { skip: catalogType !== 'medical-condition' });
  const allergySearch = useSearchAllergiesQuery(deferredDraft, { skip: catalogType !== 'allergy' });
  const [createCondition, conditionCreateState] = useCreateMedicalConditionMutation();
  const [createAllergy, allergyCreateState] = useCreateAllergyMutation();

  const query = catalogType === 'medical-condition' ? conditionSearch : allergySearch;
  const items = query.data?.items ?? [];
  const selectedNames = new Set(tags.map(normalize));
  const availableItems = items.filter((item) => !selectedNames.has(normalize(item.name)));
  const normalizedDraft = normalize(draft);
  const exactMatch = items.some((item) => normalize(item.name) === normalizedDraft) || selectedNames.has(normalizedDraft);
  const canAdd = normalizedDraft.length >= 2 && !exactMatch;
  const isAdding = conditionCreateState.isLoading || allergyCreateState.isLoading;

  function select(name: string) {
    const normalizedName = normalize(name);
    if (!normalizedName || selectedNames.has(normalizedName)) return;
    onChange([...tags, name.trim().replace(/\s+/g, ' ')]);
    setDraft('');
    setOpen(false);
  }

  async function addCustom() {
    if (!canAdd || isAdding) return;
    try {
      const created = catalogType === 'medical-condition'
        ? await createCondition(draft).unwrap()
        : await createAllergy(draft).unwrap();
      select(created.name);
      toast.success(`${created.name} added to the ${catalogType === 'medical-condition' ? 'medical conditions' : 'allergies'} list.`);
    } catch {
      toast.error(`Could not add this ${catalogType === 'medical-condition' ? 'medical condition' : 'allergy'}.`);
    }
  }

  return (
    <div>
      <label className="mb-2 block text-sm font-semibold text-[#1A2E22]">{label}</label>
      <div className="relative">
        <input
          type="search"
          role="combobox"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-autocomplete="list"
          value={draft}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onChange={(event) => { setDraft(event.target.value); setOpen(true); }}
          onKeyDown={(event) => {
            if (event.key === 'Escape') setOpen(false);
            if (event.key === 'Enter') {
              event.preventDefault();
              if (availableItems[0]) select(availableItems[0].name);
              else if (canAdd) void addCustom();
            }
          }}
          className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 pr-10 text-sm text-[#1A2E22] outline-none ring-[#0b8f37]/20 focus:border-[#0b8f37] focus:ring-2"
          placeholder={placeholder}
        />
        <svg className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C6D5F]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>

        {open ? (
          <div id={listboxId} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#E8E0D8] bg-white p-1.5 shadow-xl">
            {query.isFetching ? <p className="px-3 py-2 text-sm text-[#8A9A8D]">Searching...</p> : null}
            {query.isError ? <p className="px-3 py-2 text-sm text-[#9b4336]">Could not load suggestions.</p> : null}
            {!query.isFetching && availableItems.map((item) => (
              <button key={item.id} type="button" role="option" aria-selected="false" onMouseDown={(event) => event.preventDefault()} onClick={() => select(item.name)} className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-[#1A2E22] hover:bg-[#EBF4EE]">
                <span>{item.name}</span>{item.isCustom ? <span className="text-[10px] text-[#8A9A8D]">Custom</span> : null}
              </button>
            ))}
            {!query.isFetching && availableItems.length === 0 ? <p className="px-3 py-2 text-sm text-[#8A9A8D]">No matching options found.</p> : null}
            {canAdd ? (
              <button type="button" onMouseDown={(event) => event.preventDefault()} onClick={() => void addCustom()} disabled={isAdding} className="mt-1 flex w-full items-center gap-2 rounded-lg border-t border-[#E8E0D8] px-3 py-2.5 text-left text-sm font-semibold text-[#315C42] hover:bg-[#EBF4EE] disabled:opacity-60">
                <span className="text-lg leading-none">+</span>{isAdding ? 'Adding...' : `Add "${draft.trim()}"`}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {tags.length ? <div className="mt-3 flex flex-wrap gap-2">{tags.map((tag) => <span key={tag} className="inline-flex items-center gap-2 rounded-full border border-[#3B6B4E]/25 bg-[#EBF4EE] px-3 py-1 text-xs text-[#2d4a38]">{tag}<button type="button" onClick={() => onChange(tags.filter((current) => current !== tag))} className="text-[#5C6D5F] hover:text-[#1A2E22]" aria-label={`Remove ${tag}`}>x</button></span>)}</div> : null}
    </div>
  );
}
