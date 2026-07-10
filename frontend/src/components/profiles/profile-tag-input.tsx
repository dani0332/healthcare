'use client';

import { useState } from 'react';

type Props = {
  label: string;
  description: string;
  values: string[];
  onChange: (nextValues: string[]) => void;
  placeholder: string;
  accentClassName: string;
};

export function ProfileTagInput({
  label,
  description,
  values,
  onChange,
  placeholder,
  accentClassName,
}: Props) {
  const [draft, setDraft] = useState('');
  const inputId = `tag-input-${label.toLowerCase().replace(/\s+/g, '-')}`;

  const addValue = () => {
    const next = draft.trim();
    if (!next) return;
    if (!values.includes(next)) {
      onChange([...values, next]);
    }
    setDraft('');
  };

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={inputId}>
        {label}
      </label>
      <p className="mb-2 text-xs text-[#5c6d5f]">{description}</p>
      <div className="flex gap-2">
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              addValue();
            }
          }}
          className="min-w-0 flex-1 rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={addValue}
          className={`shrink-0 rounded-lg px-3 py-2 text-sm font-medium text-white ${accentClassName} hover:opacity-90`}
        >
          Add
        </button>
      </div>

      {values.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {values.map((value, index) => (
            <li key={`${value}-${index}`}>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#3B6B4E]/35 bg-[#3B6B4E]/10 px-3 py-1 text-sm text-[#2d4a38]">
                {value}
                <button
                  type="button"
                  onClick={() => onChange(values.filter((_, itemIndex) => itemIndex !== index))}
                  className="ml-0.5 rounded-full p-0.5 text-[#5c6d5f] hover:bg-[#3B6B4E]/20 hover:text-[#1a2e22]"
                  aria-label={`Remove ${value}`}
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
