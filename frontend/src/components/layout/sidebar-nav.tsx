'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import clsx from 'clsx';
import type { NavItem } from '@/types/layout';

type SidebarNavProps = {
  items: NavItem[];
};

function NavIcon({ label }: { label: string }) {
  const common = { width: 19, height: 19, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8 };
  if (label === 'Dashboard') return <svg {...common} aria-hidden><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-5v-7h-4v7H5a1 1 0 0 1-1-1v-8.5Z" strokeLinejoin="round" /></svg>;
  if (label === 'Medications') return <svg {...common} aria-hidden><rect x="6" y="8" width="12" height="8" rx="2" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></svg>;
  if (label === 'Appointments') return <svg {...common} aria-hidden><rect x="4" y="5" width="16" height="15" rx="2" /><path d="M8 3v4M16 3v4M4 11h16" /></svg>;
  if (label === 'To-Dos') return <svg {...common} aria-hidden><path d="m9 11 3 3L22 4" strokeLinecap="round" strokeLinejoin="round" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" strokeLinecap="round" /></svg>;
  if (label === 'Health Vitals') return <svg {...common} aria-hidden><path d="M3 12h4l2-7 4 14 2-7h6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
  if (label === 'Documents') return <svg {...common} aria-hidden><path d="M4 6h6l2 2h8v12H4V6Z" strokeLinejoin="round" /></svg>;
  if (label === 'Caregiver Guide') return <svg {...common} aria-hidden><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" strokeLinejoin="round" /></svg>;
  if (label === 'Daily Check-in') return <svg {...common} aria-hidden><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2" strokeLinecap="round" /></svg>;
  if (label === 'Preventive Care') return <svg {...common} aria-hidden><path d="M12 21s-7-4.3-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.7-7 10-7 10Z" /><path d="M9 12h6M12 9v6" /></svg>;
  if (label === 'Symptoms') return <svg {...common} aria-hidden><path d="M6 4v6a6 6 0 0 0 12 0V4M18 8v1a3 3 0 0 0 3 3" strokeLinecap="round" /><circle cx="6" cy="19" r="2" /></svg>;
  if (label === 'Care Feed') return <svg {...common} aria-hidden><path d="M4 7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H9l-4 3v-3H7a3 3 0 0 1-3-3V7Z" /></svg>;
  if (label === 'Ask AI') return <svg {...common} aria-hidden><path d="m12 3 1.2 4.2L17 8l-3.8 1L12 15l-1.2-4.2L7 8l3.8-1L12 3ZM18 14l.7 2.3L21 17l-2.3.7L18 20l-.7-2.3L15 17l2.3-.7L18 14Z" /></svg>;
  if (label === 'Care Circle' || label === 'Contacts') return <svg {...common} aria-hidden><circle cx="9" cy="8" r="3" /><path d="M4 20v-1a5 5 0 0 1 5-5 5 5 0 0 1 5 5v1M16 6a3 3 0 0 1 0 6M17 15a4 4 0 0 1 3 4" /></svg>;
  if (label === 'Bills') return <svg {...common} aria-hidden><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>;
  if (label === 'Settings') return <svg {...common} aria-hidden><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1A7 7 0 0 0 15 6l-.3-2.6h-4L10.4 6A7 7 0 0 0 9 7.1l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1A7 7 0 0 0 10.4 18l.3 2.6h4L15 18a7 7 0 0 0 1.5-1.1l2.4 1 2-3.4-2-1.5a7 7 0 0 0 .1-1Z" /></svg>;
  if (label === 'Audit Log') return <svg {...common} aria-hidden><path d="M6 3h9l3 3v15H6V3Z" /><path d="M15 3v4h4M9 11h6M9 15h6" /></svg>;
  return <svg {...common} aria-hidden><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></svg>;
}

export function SidebarNav({ items }: SidebarNavProps) {
  const pathname = usePathname();
  const sections = ['Care', 'Wellness', 'Manage'] as const;

  return (
    <nav aria-label="Primary" className="px-3">
      {sections.map((section) => {
        const sectionItems = items.filter((item) => (item.section ?? 'Care') === section);
        if (!sectionItems.length) return null;
        return (
          <div key={section} className="mb-2">
            <p className="px-3 pb-2 pt-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">{section}</p>
            <ul className="space-y-0.5">
        {sectionItems.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={clsx(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                  active
                    ? 'bg-[#7BAE8A]/20 text-[#7BAE8A]'
                    : 'text-white/55 hover:bg-white/5 hover:text-white/90',
                )}
              >
                <NavIcon label={item.label} />
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
