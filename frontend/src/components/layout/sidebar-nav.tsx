'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import type { NavItem } from '@/types/layout';

type SidebarNavProps = {
  items: NavItem[];
};

export function SidebarNav({ items }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary">
      <ul className="space-y-1.5">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={clsx(
                  'group flex items-start justify-between rounded-2xl border px-4 py-3 transition',
                  active
                    ? 'border-[#7bae8a]/35 bg-[#ebf4ee] text-[#1a2e22]'
                    : 'border-transparent bg-transparent text-[#5c6d5f] hover:border-[#e8e0d8] hover:bg-[#fbf8f4]',
                )}
              >
                <span>
                  <span className="block text-sm font-semibold">{item.label}</span>
                  <span className="mt-0.5 block text-xs leading-5 text-[#5c6d5f]">{item.hint}</span>
                </span>
                <span
                  className={clsx(
                    'mt-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                    active ? 'bg-white/70 text-[#4a7a5c]' : 'bg-[#f5efe7] text-[#8b7d6d]',
                  )}
                >
                  {active ? 'Open' : 'Go'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
