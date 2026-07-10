'use client';

import Link from 'next/link';
import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState } from 'react';

export type TableActionItem = {
  label: string;
  href?: string;
  onSelect?: () => void | Promise<void>;
  disabled?: boolean;
  destructive?: boolean;
};

type Props = {
  label: string;
  items: TableActionItem[];
};

export function TableActionsMenu({ label, items }: Props) {
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0 });

  function openMenu() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;
    const width = 192;
    const estimatedHeight = items.length * 40 + 16;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.right - width));
    const top = rect.bottom + estimatedHeight > window.innerHeight - 8
      ? Math.max(8, rect.top - estimatedHeight - 6)
      : rect.bottom + 6;
    setPosition({ top, left });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    const close = () => setOpen(false);

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [open]);

  const menu = open ? (
    <div
      ref={menuRef}
      id={menuId}
      role="menu"
      aria-label={label}
      className="fixed z-[100] w-48 rounded-lg border border-[#E8E0D8] bg-white p-1.5 shadow-[0_16px_40px_rgba(26,46,34,0.18)]"
      style={position}
    >
      {items.map((item) => {
        const classes = `block w-full rounded-md px-3 py-2 text-left text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-45 ${
          item.destructive ? 'text-[#9B4336] hover:bg-[#FDF0EE]' : 'text-[#1A2E22] hover:bg-[#F3EEE8]'
        }`;
        if (item.href && !item.disabled) {
          return <Link key={item.label} href={item.href} role="menuitem" onClick={() => setOpen(false)} className={classes}>{item.label}</Link>;
        }
        return (
          <button
            key={item.label}
            type="button"
            role="menuitem"
            disabled={item.disabled}
            onClick={() => {
              setOpen(false);
              void item.onSelect?.();
            }}
            className={classes}
          >
            {item.label}
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <div className="flex justify-end">
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => open ? setOpen(false) : openMenu()}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#E8E0D8] bg-white text-[#5C6D5F] transition hover:border-[#3B6B4E] hover:bg-[#F3EEE8] hover:text-[#1A2E22]"
        title={label}
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="1.7" />
          <circle cx="12" cy="12" r="1.7" />
          <circle cx="12" cy="19" r="1.7" />
        </svg>
      </button>
      {typeof document !== 'undefined' && menu ? createPortal(menu, document.body) : null}
    </div>
  );
}
