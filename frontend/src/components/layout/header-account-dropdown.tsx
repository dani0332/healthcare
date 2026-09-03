'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { authRoutes } from '@/lib/routes';
import { useAppSelector } from '@/store/hooks';
import { selectAuthUser } from '@/store/slices/authSlice';

export function HeaderAccountDropdown({ onSignOut }: { onSignOut: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const user = useAppSelector(selectAuthUser);
  const name = user?.fullName?.trim() || user?.email?.split('@')[0] || 'Account';
  const initial = name.charAt(0).toUpperCase();

  useEffect(() => {
    if (!isOpen) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setIsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button type="button" onClick={() => setIsOpen((open) => !open)} aria-expanded={isOpen} aria-label="Open account menu" className="flex h-10 w-10 items-center justify-center gap-2 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-1.5 text-sm font-semibold text-[#1A2E22] shadow-sm shadow-[#1A2E22]/[0.02] transition hover:border-[#D7E5DA] hover:bg-white focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/15 sm:h-12 sm:w-auto sm:max-w-[190px] sm:pl-3 sm:pr-4">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-sm font-semibold text-[#315C42]">{initial}</span>
        <span className="hidden min-w-0 truncate sm:block">{name}</span>
        <svg className="hidden h-4 w-4 shrink-0 text-[#315C42] sm:block" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="m5 7.5 5 5 5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {isOpen ? <div className="absolute right-0 top-[calc(100%+0.5rem)] z-50 w-[220px] overflow-hidden rounded-xl border border-[#E5E7EB] bg-white p-1.5 shadow-[0_16px_36px_rgba(26,46,34,0.14)]">
        <div className="border-b border-[#E8E0D8] px-3 py-2"><p className="truncate text-sm font-semibold text-[#1A2E22]">{name}</p><p className="truncate text-xs text-[#6F8178]">{user?.email}</p></div>
        <Link href={authRoutes.settings} onClick={() => setIsOpen(false)} className="block rounded-lg px-3 py-2.5 text-sm text-[#1A2E22] hover:bg-[#F4F8F5]">Settings</Link>
        <button type="button" onClick={onSignOut} className="w-full rounded-lg px-3 py-2.5 text-left text-sm text-[#A33D32] hover:bg-[#FDF4F2]">Logout</button>
      </div> : null}
    </div>
  );
}
