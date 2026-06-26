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
  if (label === 'Wellness') return <svg {...common} aria-hidden><path d="M4 13.5 8.5 9l3 3L19 4.5" strokeLinecap="round" strokeLinejoin="round" /><path d="M5 20h14" strokeLinecap="round" /></svg>;
  if (label === 'Ask AI') return <svg {...common} aria-hidden><path d="m12 3 1.2 4.2L17 8l-3.8 1L12 15l-1.2-4.2L7 8l3.8-1L12 3ZM18 14l.7 2.3L21 17l-2.3.7L18 20l-.7-2.3L15 17l2.3-.7L18 14Z" /></svg>;
  if (label === 'Care Circle' || label === 'Contacts') return <svg {...common} aria-hidden><circle cx="9" cy="8" r="3" /><path d="M4 20v-1a5 5 0 0 1 5-5 5 5 0 0 1 5 5v1M16 6a3 3 0 0 1 0 6M17 15a4 4 0 0 1 3 4" /></svg>;
  if (label === 'Bills') return <svg {...common} aria-hidden><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></svg>;
  if (label === 'Settings') return <svg {...common} aria-hidden><circle cx="12" cy="12" r="3" /><path d="M19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.4 1A7 7 0 0 0 15 6l-.3-2.6h-4L10.4 6A7 7 0 0 0 9 7.1l-2.4-1-2 3.4 2 1.5a7 7 0 0 0 0 2l-2 1.5 2 3.4 2.4-1A7 7 0 0 0 10.4 18l.3 2.6h4L15 18a7 7 0 0 0 1.5-1.1l2.4 1 2-3.4-2-1.5a7 7 0 0 0 .1-1Z" /></svg>;
  return <svg {...common} aria-hidden><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" /></svg>;
}

export function SidebarNav({ items }: SidebarNavProps) {
  const pathname = usePathname();
  const sections = ['Care', 'Wellness', 'Manage'] as const;

  function renderNavLink(item: NavItem, nested = false) {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <Link
        href={item.href}
        className={clsx(
          'group flex w-full items-center gap-3 border text-sm font-semibold transition duration-200',
          nested ? 'px-5 py-2.5' : 'px-6 py-3',
          active
            ? 'border-[#7BAE8A] bg-[#4A7A5C] text-white shadow-[0_10px_22px_rgba(74,122,92,0.22)]'
            : 'border-transparent bg-white text-[#4A7A5C] hover:border-[#DDE8E1] hover:bg-[#F4F8F5] hover:text-[#1A2E22]',
        )}
      >
        <span
          className={clsx(
            'flex shrink-0 items-center justify-center transition',
            nested ? 'h-7 w-7' : 'h-8 w-8',
            active ? 'bg-white/18 text-white' : 'bg-[#EBF4EE] text-[#4A7A5C] group-hover:bg-white',
          )}
        >
          <NavIcon label={item.label} />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  return (
    <nav aria-label="Primary" className="w-full">
      {sections.map((section) => {
        const sectionItems = items.filter((item) => (item.section ?? 'Care') === section);
        if (!sectionItems.length) return null;
        if (section === 'Wellness') {
          const active = sectionItems.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));

          return (
            <div key={section} className="mb-4">
              <div className="mb-4">
                <p className="px-6 pb-2 pt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7A8A7F]">{section}</p>
                <ul className="space-y-1">
                  {sectionItems.map((item) => (
                    <li key={item.href}>
                      {renderNavLink(item)}
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="px-6 pb-2 pt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7A8A7F]">Wellness menu</p>
                <div className="group/wellness">
                  <button
                    type="button"
                    className={clsx(
                      'flex w-full items-center gap-3 border px-6 py-3 text-left text-sm font-semibold transition duration-200',
                      active
                        ? 'border-[#7BAE8A] bg-[#4A7A5C] text-white shadow-[0_10px_22px_rgba(74,122,92,0.22)]'
                        : 'border-transparent bg-white text-[#4A7A5C] hover:border-[#DDE8E1] hover:bg-[#F4F8F5] hover:text-[#1A2E22]',
                    )}
                    aria-expanded={active}
                  >
                    <span
                      className={clsx(
                        'flex h-8 w-8 shrink-0 items-center justify-center transition',
                        active ? 'bg-white/18 text-white' : 'bg-[#EBF4EE] text-[#4A7A5C] group-hover/wellness:bg-white',
                      )}
                    >
                      <NavIcon label="Wellness" />
                    </span>
                    <span className="flex-1 truncate">Wellness</span>
                    <svg className="h-4 w-4 shrink-0 transition group-hover/wellness:rotate-180 group-focus-within/wellness:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                  <ul className="max-h-0 overflow-hidden border-l border-[#DDE8E1] bg-[#FBF8F4] pl-4 transition-all duration-200 group-hover/wellness:max-h-80 group-focus-within/wellness:max-h-80">
                    {sectionItems.map((item) => (
                      <li key={item.href} className="py-1">
                        {renderNavLink(item, true)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          );
        }
        return (
          <div key={section} className="mb-4">
            <p className="px-6 pb-2 pt-2 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7A8A7F]">{section}</p>
            <ul className="space-y-1">
        {sectionItems.map((item) => {
          return (
            <li key={item.href}>
              {renderNavLink(item)}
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
