'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

export function SearchBar() {
  const router = useRouter();
  const [query, setQuery] = useState('');

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (trimmed.length < 2) return;
    router.push(`/search?q=${encodeURIComponent(trimmed)}`);
  }

  return (
    <form onSubmit={handleSubmit} className="relative w-full">
      <svg className="pointer-events-none absolute left-5 top-1/2 h-5 w-5 -translate-y-1/2 text-[#16803B]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="m21 21-4.35-4.35m2.1-5.4a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0Z" />
      </svg>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Search here..."
        maxLength={100}
        className="h-[54px] w-full rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-12 py-2 text-base text-[#1A2E22] shadow-sm shadow-[#1A2E22]/[0.02] placeholder:text-[#7B8C83] focus:border-[#D7E5DA] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/15"
      />
      <button type="submit" className="sr-only" aria-label="Search">Search</button>
    </form>
  );
}

export function HeaderSearchToggle() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const input = containerRef.current?.querySelector<HTMLInputElement>('input[type="search"]');
    input?.focus();

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeydown);

    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeydown);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="relative flex justify-end">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] text-[#1A2E22] shadow-sm shadow-[#1A2E22]/[0.02] transition hover:border-[#D7E5DA] hover:bg-white"
        aria-label={open ? 'Close search' : 'Open search'}
        title="Search"
      >
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden>
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      </button>

      {open ? (
        <div className="fixed left-4 right-4 top-[4.25rem] z-50 origin-top animate-in fade-in zoom-in-95 duration-150 sm:absolute sm:left-auto sm:right-0 sm:top-[calc(100%+0.55rem)] sm:w-[320px] sm:origin-top-right">
          <SearchBar />
        </div>
      ) : null}
    </div>
  );
}
