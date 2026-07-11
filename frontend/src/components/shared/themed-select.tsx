'use client';

import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState } from 'react';

export type ThemedSelectOption<TValue extends string> = {
  value: TValue;
  label: string;
};

type Props<TValue extends string> = {
  ariaLabel: string;
  value: TValue;
  options: ThemedSelectOption<TValue>[];
  onChange: (value: TValue) => void;
  disabled?: boolean;
  className?: string;
  menuWidth?: number;
};

export function ThemedSelect<TValue extends string>({
  ariaLabel,
  value,
  options,
  onChange,
  disabled,
  className,
  menuWidth = 180,
}: Props<TValue>) {
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, width: menuWidth });
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  function openMenu() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const width = Math.max(menuWidth, rect.width);
    const estimatedHeight = options.length * 42 + 12;
    const left = Math.max(8, Math.min(window.innerWidth - width - 8, rect.left));
    const top =
      rect.bottom + estimatedHeight > window.innerHeight - 8
        ? Math.max(8, rect.top - estimatedHeight - 6)
        : rect.bottom + 6;

    setPosition({ top, left, width });
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!buttonRef.current?.contains(target) && !menuRef.current?.contains(target)) {
        setOpen(false);
      }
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
      role="listbox"
      aria-label={ariaLabel}
      className="fixed z-[100] overflow-hidden rounded-2xl border border-[#d8e5dc] bg-white py-1.5 shadow-[0_18px_35px_rgba(26,46,34,0.16)]"
      style={{ top: position.top, left: position.left, width: position.width }}
    >
      {options.map((option) => {
        const isSelected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="option"
            aria-selected={isSelected}
            onClick={() => {
              setOpen(false);
              onChange(option.value);
            }}
            className={[
              'flex w-full items-center px-4 py-2.5 text-left text-sm font-semibold transition',
              isSelected ? 'bg-[#EBF4EE] text-[#1f5138]' : 'text-[#315C42] hover:bg-[#F6FAF7]',
            ].join(' ')}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  ) : null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={[
          'inline-flex min-h-[38px] min-w-[9rem] items-center justify-between gap-3 rounded-full border px-4 py-1.5 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/30 disabled:cursor-not-allowed disabled:opacity-60',
          className ?? 'border-[#3B6B4E]/35 bg-white text-[#315C42] hover:bg-[#F6FAF7]',
        ].join(' ')}
      >
        <span>{selectedOption?.label ?? 'Select'}</span>
        <span
          aria-hidden="true"
          className={[
            'h-2.5 w-2.5 border-b-2 border-r-2 border-current transition-transform',
            open ? 'rotate-[225deg]' : 'rotate-45',
          ].join(' ')}
        />
      </button>
      {typeof document !== 'undefined' && menu ? createPortal(menu, document.body) : null}
    </>
  );
}
