'use client';

import { useState } from 'react';

type TagEditorProps = {
  label: string;
  placeholder: string;
  tags: string[];
  onChange: (tags: string[]) => void;
};

export function TagEditor({ label, placeholder, tags, onChange }: TagEditorProps) {
  const [draft, setDraft] = useState('');

  function commit() {
    const value = draft.trim();
    if (!value || tags.includes(value)) {
      return;
    }

    onChange([...tags, value]);
    setDraft('');
  }

  return (
    <div>
      <label className="mb-1 block text-sm font-medium text-[#2d4a38]">{label}</label>
      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              commit();
            }
          }}
          className="min-w-0 flex-1 rounded-xl border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#3B6B4E]/30 focus:border-[#3B6B4E] focus:ring-2"
          placeholder={placeholder}
        />
        <button
          type="button"
          onClick={commit}
          className="rounded-xl bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#315C42]"
        >
          Add
        </button>
      </div>

      {tags.length > 0 ? (
        <div className="mt-3 flex flex-wrap gap-2">
          {tags.map((tag) => (
            <span key={tag} className="inline-flex items-center gap-2 rounded-full border border-[#3B6B4E]/25 bg-[#EBF4EE] px-3 py-1 text-xs text-[#2d4a38]">
              {tag}
              <button
                type="button"
                onClick={() => onChange(tags.filter((currentTag) => currentTag !== tag))}
                className="rounded-full text-[#5C6D5F] transition hover:text-[#1A2E22]"
                aria-label={`Remove ${tag}`}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}
