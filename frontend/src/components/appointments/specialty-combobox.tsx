'use client';

import { useDeferredValue, useEffect, useId, useState } from 'react';
import { useSearchAppointmentSpecialtiesQuery } from '@/store/api/appointmentsApi';

type Props = {
  id: string;
  value: string;
  selectedId: string | null;
  onChange: (name: string, id: string | null) => void;
  disabled?: boolean;
  inputClassName?: string;
};

export function SpecialtyCombobox({ id, value, selectedId, onChange, disabled, inputClassName }: Props) {
  const generatedId = useId();
  const listboxId = `${generatedId}-specialties`;
  const [query, setQuery] = useState(value);
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  useEffect(() => setQuery(value), [value]);
  const deferredQuery = useDeferredValue(query.trim());
  const search = useSearchAppointmentSpecialtiesQuery(deferredQuery);
  const items = search.data?.items ?? [];

  function select(item: { id: string; name: string }) {
    onChange(item.name, item.id);
    setQuery(item.name);
    setOpen(false);
    setHighlightedIndex(-1);
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="search"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={highlightedIndex >= 0 ? `${listboxId}-${highlightedIndex}` : undefined}
        disabled={disabled}
        value={query}
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          onChange(next, null);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false);
            return;
          }
          if (!open || items.length === 0) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlightedIndex((current) => (current + 1) % items.length);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlightedIndex((current) => (current <= 0 ? items.length - 1 : current - 1));
          } else if (event.key === 'Enter' && highlightedIndex >= 0) {
            event.preventDefault();
            select(items[highlightedIndex]);
          }
        }}
        className={inputClassName ?? 'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2'}
        placeholder="Search specialties..."
      />
      {selectedId ? <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#315C42]">Selected</span> : null}

      {open ? (
        <div id={listboxId} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#DDE7E1] bg-white p-1 shadow-xl">
          {search.isFetching ? <p className="px-3 py-2 text-sm text-[#8A9A8D]">Searching specialties...</p> : null}
          {!search.isFetching && items.length === 0 ? <p className="px-3 py-2 text-sm text-[#8A9A8D]">No matching specialty found.</p> : null}
          {items.map((item, index) => (
            <button
              id={`${listboxId}-${index}`}
              key={item.id}
              type="button"
              role="option"
              aria-selected={item.id === selectedId}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(item)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                index === highlightedIndex || item.id === selectedId ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'text-[#2D4A38] hover:bg-[#F4F8F5]'
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
