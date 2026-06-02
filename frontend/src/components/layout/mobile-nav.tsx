'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import type { NavItem } from '@/types/layout';

type MobileNavProps = {
  items: NavItem[];
  onSignOut: () => void;
};

export function MobileNav({ items, onSignOut }: MobileNavProps) {
  const pathname = usePathname();

  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#e8e0d8] bg-white/95 px-3 py-2.5 shadow-[0_-10px_30px_rgba(26,46,34,0.08)] backdrop-blur lg:hidden">
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                'rounded-2xl px-3 py-2 text-center text-xs font-semibold transition',
                active ? 'bg-[#ebf4ee] text-[#1a2e22]' : 'bg-[#faf7f3] text-[#5c6d5f]',
              )}
            >
              {item.label}
            </Link>
          );
        })}
        <button
          type="button"
          onClick={onSignOut}
          className="rounded-2xl bg-[#1a2e22] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#274131]"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
