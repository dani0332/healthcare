'use client';

import { useEffect, useId, useState } from 'react';
import { useSearchMedicationNamesQuery } from '@/store/api/medicationsApi';

type Props = {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSelected?: (value: string) => void;
  disabled?: boolean;
  className?: string;
};

export function MedicationNameCombobox({ id, value, onChange, onSelected, disabled, className }: Props) {
  const generatedId = useId();
  const listboxId = `${generatedId}-medication-suggestions`;
  const [debouncedValue, setDebouncedValue] = useState('');
  const [selectedValue, setSelectedValue] = useState(value.trim());
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    if (!value.trim()) {
      setSelectedValue('');
      setOpen(false);
    }
  }, [value]);

  const search = useSearchMedicationNamesQuery(debouncedValue, {
    skip: debouncedValue.length < 1 || debouncedValue === selectedValue,
  });
  const suggestions = search.data?.suggestions ?? [];

  useEffect(() => {
    setHighlightedIndex(-1);
    setOpen(debouncedValue.length >= 1 && debouncedValue !== selectedValue && suggestions.length > 0);
  }, [debouncedValue, selectedValue, suggestions]);

  function select(name: string) {
    setSelectedValue(name);
    setDebouncedValue(name);
    onChange(name);
    onSelected?.(name);
    setOpen(false);
    setHighlightedIndex(-1);
  }

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={highlightedIndex >= 0 ? `${listboxId}-${highlightedIndex}` : undefined}
        disabled={disabled}
        value={value}
        onChange={(event) => {
          setSelectedValue('');
          onChange(event.target.value);
          setOpen(true);
        }}
        onFocus={() => suggestions.length > 0 && value.trim() !== selectedValue && setOpen(true)}
        onClick={() => {
          if (value.trim() === selectedValue) {
            setSelectedValue('');
          }
          setOpen(true);
        }}
        onBlur={() => window.setTimeout(() => setOpen(false), 120)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            setOpen(false);
            return;
          }
          if (!open || suggestions.length === 0) return;
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            setHighlightedIndex((current) => (current + 1) % suggestions.length);
          } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setHighlightedIndex((current) => (current <= 0 ? suggestions.length - 1 : current - 1));
          } else if (event.key === 'Enter' && highlightedIndex >= 0) {
            event.preventDefault();
            select(suggestions[highlightedIndex]);
          }
        }}
        className={className ?? 'w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2 disabled:opacity-60'}
        placeholder="e.g. Metformin"
      />

      {search.isFetching && debouncedValue.length >= 1 ? (
        <p className="mt-1 text-xs text-[#5C6D5F]">Looking up medications...</p>
      ) : null}

      {open && debouncedValue.length >= 1 ? (
        <div id={listboxId} role="listbox" className="absolute z-30 mt-1 max-h-60 w-full overflow-y-auto rounded-[8px] border border-[#dfe5e1] bg-white p-1 shadow-xl">
          {search.isError ? (
            <p className="px-3 py-2 text-sm text-[#9B4336]">Medication lookup is temporarily unavailable. Please refresh and try again, or enter the name manually.</p>
          ) : null}
          {!search.isFetching && !search.isError && suggestions.length === 0 ? (
            <p className="px-3 py-2 text-sm text-[#8A9A8D]">No matching medications found. You can still enter the name manually.</p>
          ) : null}
          {suggestions.map((suggestion, index) => (
            <button
              id={`${listboxId}-${index}`}
              key={suggestion}
              type="button"
              role="option"
              aria-selected={index === highlightedIndex}
              onMouseEnter={() => setHighlightedIndex(index)}
              onPointerDown={(event) => {
                event.preventDefault();
                select(suggestion);
              }}
              title={suggestion}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm leading-5 transition ${
                index === highlightedIndex ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'text-[#2D4A38] hover:bg-[#F4F8F5]'
              }`}
            >
              <span className="block truncate">{suggestion}</span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
