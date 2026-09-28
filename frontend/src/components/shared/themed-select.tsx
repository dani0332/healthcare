'use client';

import { createPortal } from 'react-dom';
import type { ReactNode } from 'react';
import { useEffect, useId, useRef, useState } from 'react';

export type ThemedSelectOption<TValue extends string> = {
  value: TValue;
  label: string;
};

type Props<TValue extends string> = {
  id?: string;
  ariaLabel: string;
  value: TValue;
  options: ThemedSelectOption<TValue>[];
  onChange: (value: TValue) => void;
  disabled?: boolean;
  className?: string;
  menuWidth?: number;
  placeholder?: string;
  selectedLabel?: string;
  selectedContent?: ReactNode;
  renderOption?: (option: ThemedSelectOption<TValue>, selected: boolean) => ReactNode;
  variant?: 'toolbar' | 'field';
  chevronVariant?: 'css' | 'card';
};

export function ThemedSelect<TValue extends string>({
  id,
  ariaLabel,
  value,
  options,
  onChange,
  disabled,
  className,
  menuWidth = 180,
  placeholder = 'Select',
  selectedLabel,
  selectedContent,
  renderOption,
  variant = 'toolbar',
  chevronVariant = 'css',
}: Props<TValue>) {
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState({ top: 0, left: 0, width: menuWidth });
  const selectedOption = options.find((option) => option.value === value) ?? (variant === 'toolbar' ? options[0] : undefined);

  function openMenu() {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return;

    const width = Math.min(Math.max(menuWidth, rect.width), window.innerWidth - 16);
    const estimatedHeight = Math.min(options.length * 42 + 12, 260);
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
    const closeOnScroll = (event: Event) => {
      const target = event.target as Node | null;
      if (!target || !menuRef.current?.contains(target)) {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', closeOnScroll, true);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', closeOnScroll, true);
    };
  }, [open]);

  const menu = open ? (
    <div
      ref={menuRef}
      id={menuId}
      role="listbox"
      aria-label={ariaLabel}
      className={`fixed z-[100] max-h-60 overflow-y-auto border border-[#d8e5dc] bg-white shadow-[0_18px_35px_rgba(26,46,34,0.16)] ${variant === 'field' ? 'rounded-xl' : 'rounded-2xl'}`}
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
              'flex w-full items-center justify-between text-left text-sm transition',
              variant === 'field' ? 'px-3 py-2.5 first:rounded-t-[0.7rem] last:rounded-b-[0.7rem]' : 'px-4 py-2.5 font-semibold',
              isSelected ? 'bg-[#EBF4EE] font-semibold text-[#1f5138]' : 'text-[#315C42] hover:bg-[#F6FAF7]',
            ].join(' ')}
          >
            {renderOption ? renderOption(option, isSelected) : option.label}
            {variant === 'field' && isSelected ? (
              <svg className="h-4 w-4 shrink-0 text-[#315C42]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M20 6 9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            ) : null}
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
        id={id}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        className={[
          variant === 'field'
            ? 'flex min-h-[48px] w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm leading-6 shadow-none transition focus:outline-none disabled:cursor-not-allowed disabled:opacity-60'
            : 'inline-flex min-h-[38px] min-w-[9rem] items-center justify-between gap-3 rounded-full border px-4 py-1.5 text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-[#3B6B4E]/30 disabled:cursor-not-allowed disabled:opacity-60',
          variant === 'field' && open ? 'border-[#315C42] ring-4 ring-[#DCEDE2]' : variant === 'field' ? 'focus:ring-2 focus:ring-[#108135]/15' : '',
          className ?? (variant === 'field' ? 'border-[#DCE8E0] bg-white text-[#1A2E22] hover:border-[#108135]' : 'border-[#3B6B4E]/35 bg-white text-[#315C42] hover:bg-[#F6FAF7]'),
        ].join(' ')}
      >
        <span className={selectedOption ? undefined : variant === 'field' ? 'text-[#789087]' : undefined}>
          {selectedOption ? selectedContent ?? selectedLabel ?? selectedOption.label : placeholder}
        </span>
        {chevronVariant === 'card' ? (
          <svg
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-[#315C42] transition-transform ${open ? 'rotate-180' : ''}`}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          >
            <path d="m4 6 4 4 4-4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        ) : (
          <span
            aria-hidden="true"
            className="h-2 w-2 border-b-[1.5px] border-r-[1.5px] border-current transition-transform"
            style={{ transform: open ? 'rotate(225deg)' : 'rotate(45deg)' }}
          />
        )}
      </button>
      {typeof document !== 'undefined' && menu ? createPortal(menu, document.body) : null}
    </>
  );
}
