'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import clsx from 'clsx';
import type { NavItem } from '@/types/layout';
import { DashboardIcon, SIDEBAR_ICON_BY_LABEL } from './sidebar-icons';

type SidebarNavProps = {
  items: NavItem[];
  onNavigate?: () => void;
  onSignOut?: () => void;
};

/**
 * One menu item's icon.
 *
 * `active` is no longer a parameter: these are stroked in `currentColor`, so the active
 * colour comes from the link that holds them. It used to be a `filter` chain --
 * `invert(31%) sepia(79%) saturate(786%) hue-rotate(103deg)` -- approximating the brand
 * green by pushing a flat image through hue rotation.
 */
function NavIcon({ label, nested = false }: { label: string; nested?: boolean }) {
  const Icon = SIDEBAR_ICON_BY_LABEL[label] ?? DashboardIcon;
  return <Icon className={clsx('transition duration-200', nested ? 'h-5 w-5' : 'h-[21px] w-[21px]')} />;
}

export function SidebarNav({ items, onNavigate, onSignOut }: SidebarNavProps) {
  const pathname = usePathname();
  const [openSection, setOpenSection] = useState<string | null>(null);
  const dashboardItem = items.find((item) => item.label === 'Dashboard') ?? null;
  const primaryItems = items.filter((item) => !item.section && item.label !== 'Dashboard' && item.label !== 'Preventive Care');
  const afterCaregiverItems = items.filter((item) => !item.section && item.label === 'Preventive Care');
  const settingsItems = items.filter((item) => item.section === 'Settings');
  const groupedSections = (['Daily Care', 'Caregivers'] as const).map((section) => ({
    section,
    items: items.filter((item) => item.section === section),
  }));
  const activeSection = groupedSections.find(({ items: sectionItems }) =>
    sectionItems.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`)),
  )?.section ?? null;

  useEffect(() => {
    setOpenSection(activeSection);
  }, [activeSection]);

  function renderNavLink(item: NavItem, nested = false) {
    const active = pathname === item.href || pathname.startsWith(`${item.href}/`);

    return (
      <Link
        href={item.href}
        onClick={onNavigate}
        className={clsx(
          'group flex w-full items-center gap-3 rounded-md border text-[14px] font-medium leading-normal transition duration-200',
          nested ? 'px-3 py-[9px]' : 'px-3 py-[11px]',
          active
            ? 'border-transparent bg-[#EBF4EE] font-semibold text-[#0C8A3D] shadow-none'
            : 'border-transparent bg-transparent text-[#1E2E28] hover:bg-[#F4F8F5] hover:text-[#0C8A3D]',
        )}
      >
        <span
          className={clsx(
            'flex shrink-0 items-center justify-center text-[#1E2E28] transition group-hover:text-[#0C8A3D]',
            nested ? 'h-5 w-5' : 'h-[21px] w-[21px]',
            active ? 'text-[#0C8A3D]' : '',
          )}
        >
          <NavIcon label={item.label} nested={nested} />
        </span>
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  function renderNestedGroup(section: 'Daily Care' | 'Caregivers', sectionItems: NavItem[]) {
    if (!sectionItems.length) return null;

    const hasActiveChild = sectionItems.some((item) => pathname === item.href || pathname.startsWith(`${item.href}/`));
    const expanded = openSection === section;

    return (
      <div key={section} className="group/menu">
        <button
          type="button"
          onClick={() => setOpenSection((current) => (current === section ? null : section))}
          className={clsx(
            'flex w-full items-center gap-3 rounded-md border px-3 py-[11px] text-left text-[14px] font-medium leading-normal transition duration-200',
            hasActiveChild
              ? 'border-transparent bg-transparent text-[#0C8A3D] shadow-none'
              : 'border-transparent bg-transparent text-[#1E2E28] hover:bg-[#F4F8F5] hover:text-[#0C8A3D]',
          )}
          aria-expanded={expanded}
        >
          <span
            className={clsx(
              'flex h-[21px] w-[21px] shrink-0 items-center justify-center text-[#1E2E28] transition group-hover/menu:text-[#0C8A3D]',
              hasActiveChild ? 'text-[#0C8A3D]' : '',
            )}
          >
            <NavIcon label={section} />
          </span>
          <span className="flex-1 truncate">{section}</span>
          <svg
            className={clsx(
              'h-3.5 w-3.5 shrink-0 transition',
              expanded ? 'rotate-180' : '',
            )}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            aria-hidden
          >
            <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <ul
          className={clsx(
            'ml-3 max-h-0 overflow-hidden bg-transparent transition-all duration-200',
            expanded ? 'max-h-[2000px] overflow-visible' : '',
          )}
        >
          {sectionItems.map((item) => (
            <li key={item.href}>
              {renderNavLink(item, true)}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <nav aria-label="Primary" className="w-full px-5">
      <ul className="space-y-1 pb-4">
        {dashboardItem ? <li>{renderNavLink(dashboardItem)}</li> : null}
        {primaryItems.map((item) => (
          <li key={item.href}>{renderNavLink(item)}</li>
        ))}
        {groupedSections.map(({ section, items: sectionItems }) => (
          <li key={section}>{renderNestedGroup(section, sectionItems)}</li>
        ))}
        {afterCaregiverItems.map((item) => (
          <li key={item.href}>{renderNavLink(item)}</li>
        ))}
        {settingsItems.map((item) => (
          <li key={item.href}>{renderNavLink(item)}</li>
        ))}
        {onSignOut ? (
          <li>
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                onSignOut();
              }}
              className="group flex w-full items-center gap-3 rounded-md border border-transparent px-3 py-[11px] text-left text-[14px] font-medium leading-normal text-[#A33D32] transition duration-200 hover:bg-[#FDF4F2]"
            >
              <span className="flex h-[21px] w-[21px] shrink-0 items-center justify-center text-[#A33D32]" aria-hidden>
                <svg className="h-[19px] w-[19px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h4" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M14 16l4-4-4-4" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18 12H9" />
                </svg>
              </span>
              <span>Logout</span>
            </button>
          </li>
        ) : null}
      </ul>
    </nav>
  );
}
