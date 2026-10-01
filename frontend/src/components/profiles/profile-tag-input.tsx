'use client';

import { useState } from 'react';

type Props = {
  label: string;
  description: string;
  values: string[];
  onChange: (nextValues: string[]) => void;
  placeholder: string;
  accentClassName: string;
  variant?: 'default' | 'theme';
};

export function ProfileTagInput({
  label,
  description,
  values,
  onChange,
  placeholder,
  accentClassName,
  variant = 'default',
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
      <label className={`mb-1 block text-sm font-medium ${variant === 'theme' ? 'text-[#20362C]' : 'text-[#2d4a38]'}`} htmlFor={inputId}>
        {label}
      </label>
      <p className={`mb-2 text-xs ${variant === 'theme' ? 'text-[#789086]' : 'text-[#5c6d5f]'}`}>{description}</p>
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
        className={`min-w-0 flex-1 rounded-lg border px-3 py-2.5 text-sm outline-none placeholder:text-[#8A9A8D] focus:ring-2 ${variant === 'theme' ? 'h-12 border-[#DCE8E0] bg-white text-[#20362C] focus:border-[#108135] focus:ring-[#108135]/15' : 'border-[#3B6B4E]/40 bg-white text-[#1a2e22] shadow-sm ring-[#3B6B4E]/30 focus:border-[#3B6B4E]'}`}
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={addValue}
          className={`shrink-0 rounded-lg px-3 py-2.5 text-sm font-semibold text-white ${accentClassName} hover:opacity-90`}
        >
          Add
        </button>
      </div>

      {values.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-2">
          {values.map((value, index) => (
            <li key={`${value}-${index}`}>
              <span className={`inline-flex items-center gap-1 rounded-md border px-3 py-1 text-sm ${variant === 'theme' ? 'border-[#BFDCC7] bg-[#EAF5ED] text-[#20362C]' : 'border-[#3B6B4E]/35 bg-[#3B6B4E]/10 text-[#2d4a38]'}`}>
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
