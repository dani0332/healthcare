"use client";

import { startTransition, useCallback, useEffect, useId, useRef, useState } from "react";
import { searchMedications } from "@/lib/fda";

type Props = {
  id?: string;
  name: string;
  onChange: (value: string) => void;
  onSelected?: (name: string) => void;
  disabled?: boolean;
  className?: string;
};

export function MedicationNameInput({
  id: idProp,
  name,
  onChange,
  onSelected,
  disabled,
  className,
}: Props) {
  const reactId = useId();
  const listboxId = `${reactId}-suggestions`;
  const inputId = idProp ?? `${reactId}-name`;

  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(-1);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (trimmed.length < 3) {
      startTransition(() => {
        setSuggestions([]);
        setOpen(false);
        setLoading(false);
      });
      return;
    }
    startTransition(() => {
      setLoading(true);
    });
    const results = await searchMedications(trimmed);
    startTransition(() => {
      setLoading(false);
      setSuggestions(results);
      setOpen(results.length > 0);
      setHighlight(-1);
    });
  }, []);

  useEffect(() => {
    void runSearch(name);
  }, [name, runSearch]);

  useEffect(() => {
    function onDocMouseDown(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocMouseDown);
    return () => document.removeEventListener("mousedown", onDocMouseDown);
  }, []);

  function pick(s: string) {
    onSelected?.(s);
    onChange(s);
    setOpen(false);
    setHighlight(-1);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (!open || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => (h + 1) % suggestions.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => (h <= 0 ? suggestions.length - 1 : h - 1));
    } else if (e.key === "Enter" && highlight >= 0) {
      e.preventDefault();
      pick(suggestions[highlight]!);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  const fieldClass =
    className ??
    "w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2";

  return (
    <div ref={wrapRef} className="relative">
      <input
        id={inputId}
        type="text"
        required
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-autocomplete="list"
        disabled={disabled}
        value={name}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => suggestions.length > 0 && setOpen(true)}
        onKeyDown={onKeyDown}
        className={fieldClass}
        placeholder="e.g. Lisinopril"
      />
      {loading && name.trim().length >= 3 && (
        <p className="mt-1 text-xs text-[#5c6d5f]">Looking up medications…</p>
      )}
      {open && suggestions.length > 0 && (
        <ul
          id={listboxId}
          role="listbox"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-auto rounded-lg border border-[#7BAE8A]/35 bg-white py-1 shadow-lg"
        >
          {suggestions.map((s, i) => (
            <li key={`${s}-${i}`} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={i === highlight}
                className={`w-full px-3 py-2 text-left text-sm ${
                  i === highlight ? "bg-[#7BAE8A]/15 text-[#1a2e22]" : "text-[#2d4a38] hover:bg-[#7BAE8A]/10"
                }`}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
              >
                {s}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
