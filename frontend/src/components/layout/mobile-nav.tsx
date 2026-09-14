'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import type { NavItem } from '@/types/layout';
import { authRoutes } from '@/lib/routes';
import { BrandLogo } from './brand-logo';
import { SidebarNav } from './sidebar-nav';

type MobileNavProps = {
  items: NavItem[];
  open: boolean;
  onClose: () => void;
  onSignOut: () => void;
};

export function MobileNav({ items, open, onClose, onSignOut }: MobileNavProps) {
  const pathname = usePathname();

  useEffect(() => {
    if (open) {
      onClose();
    }
    // Close the drawer after a route change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const handleKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', handleKeydown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeydown);
    };
  }, [onClose, open]);

  return (
    <div className={`fixed inset-0 z-50 lg:hidden ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <button
        type="button"
        aria-label="Close menu"
        onClick={onClose}
        className={`absolute inset-0 bg-[#1A2E22]/45 transition-opacity ${open ? 'opacity-100' : 'opacity-0'}`}
      />

      <div
        className={`relative flex h-full w-[min(86vw,320px)] flex-col border-r border-[#E8E0D8] bg-white transition-[transform,box-shadow] duration-200 ${
          open ? 'translate-x-0 shadow-[20px_0_50px_rgba(26,46,34,0.18)]' : '-translate-x-full shadow-none'
        }`}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        <div className="flex items-center justify-between border-b border-[#E8E0D8] px-5 py-5">
          <BrandLogo href={authRoutes.dashboard} ariaLabel="Welluna home" priority imageClassName="w-[168px]" />
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center border border-[#E8E0D8] bg-white text-[#315C42] transition hover:bg-[#EBF4EE]"
            aria-label="Close menu"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto py-5">
          <SidebarNav items={items} onNavigate={onClose} />
        </div>

        <div className="border-t border-[#E8E0D8] p-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSignOut();
            }}
            className="flex w-full items-center justify-center gap-2 bg-[#3B6B4E] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#315C42]"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 16l4-4-4-4" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M18 12H9" />
            </svg>
            Sign out
          </button>
        </div>
      </div>
    </div>
  );
}
