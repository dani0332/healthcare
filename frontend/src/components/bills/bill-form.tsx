'use client';

import { useEffect, useRef, useState } from 'react';
import type { BillCategory, BillCreateInput, BillRecurrence, BillRecord } from '@/types/bills';
import { BILL_CATEGORY_LABELS, BILL_RECURRENCE_LABELS } from '@/lib/bills';

const categories = Object.entries(BILL_CATEGORY_LABELS) as [BillCategory, string][];
const recurrences = Object.entries(BILL_RECURRENCE_LABELS) as [BillRecurrence, string][];

type BillFormProps = {
  profileId: string;
  idPrefix?: string;
  variant?: 'default' | 'locked';
  isSaving?: boolean;
  bill?: BillRecord;
  submitLabel?: string;
  onSubmit: (data: BillCreateInput) => Promise<void> | void;
  onCancel?: () => void;
};

function initialAmount(bill?: BillRecord) {
  return bill?.amount == null ? '' : String(bill.amount);
}

type BillSelectOption = {
  value: string;
  label: string;
};

function BillSelect({
  id,
  value,
  options,
  className,
  onChange,
}: {
  id: string;
  value: string;
  options: BillSelectOption[];
  className: string;
  onChange: (value: string) => void;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const selectedOption = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!isOpen) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`${className} flex items-center justify-between text-left`}
        onClick={() => setIsOpen((open) => !open)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setIsOpen(true);
          }
        }}
      >
        <span>{selectedOption?.label}</span>
        <svg className={`h-4 w-4 shrink-0 text-[#20362C] transition-transform ${isOpen ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {isOpen ? (
        <div role="listbox" aria-labelledby={id} className="absolute inset-x-0 top-full z-30 mt-2 max-h-60 overflow-y-auto rounded-lg border border-[#DCE8E0] bg-white p-1.5 shadow-[0_12px_28px_rgba(32,54,44,0.14)]">
          {options.map((option) => {
            const isSelected = option.value === value;
            return (
              <button
                key={option.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                className={`flex min-h-10 w-full items-center justify-between rounded-md px-3 py-2 text-left text-sm transition ${isSelected ? 'bg-[#EAF5ED] font-semibold text-[#108135]' : 'text-[#20362C] hover:bg-[#F5FAF6]'}`}
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
              >
                <span>{option.label}</span>
                {isSelected ? (
                  <svg className="h-4 w-4 text-[#108135]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="m5 12 4 4L19 6" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export function BillForm({ profileId, idPrefix, variant = 'default', isSaving = false, bill, submitLabel, onSubmit, onCancel }: BillFormProps) {
  const [name, setName] = useState(bill?.name ?? '');
  const [category, setCategory] = useState<BillCategory>(bill?.category ?? 'utility');
  const [amount, setAmount] = useState(initialAmount(bill));
  const [dueDate, setDueDate] = useState(bill?.due_date ?? '');
  const [isRecurring, setIsRecurring] = useState(Boolean(bill?.is_recurring));
  const [recurrence, setRecurrence] = useState<BillRecurrence>(bill?.recurrence ?? 'monthly');
  const [notes, setNotes] = useState(bill?.notes ?? '');

  const fieldClass = variant === 'locked'
    ? 'min-h-[48px] w-full rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 text-sm leading-6 text-[#20362C] outline-none placeholder:text-[#8A9A8D] transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15'
    : 'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2';
  const selectClass = variant === 'locked' ? fieldClass : `${fieldClass} pr-11`;
  const labelClass = `mb-1 block text-sm font-medium ${variant === 'locked' ? 'text-[#20362C]' : 'text-[#2d4a38]'}`;
  const fieldId = (name: string) => `${idPrefix ? `${idPrefix}-` : ''}bill-${name}`;
  const isEdit = Boolean(bill);

  useEffect(() => {
    setName(bill?.name ?? '');
    setCategory(bill?.category ?? 'utility');
    setAmount(initialAmount(bill));
    setDueDate(bill?.due_date ?? '');
    setIsRecurring(Boolean(bill?.is_recurring));
    setRecurrence(bill?.recurrence ?? 'monthly');
    setNotes(bill?.notes ?? '');
  }, [bill]);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await onSubmit({
      profileId,
      name,
      category,
      amount,
      dueDate,
      isRecurring,
      recurrence: isRecurring ? recurrence : null,
      notes,
    });
    if (!isEdit) {
      setName('');
      setCategory('utility');
      setAmount('');
      setDueDate('');
      setIsRecurring(false);
      setRecurrence('monthly');
      setNotes('');
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className={labelClass} htmlFor={fieldId('name')}>
          Bill name <span className="text-[#b85a2c]">*</span>
        </label>
        <input id={fieldId('name')} required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} placeholder="e.g. Medicare Part B, Electric bill" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor={fieldId('category')}>
            Category <span className="text-[#b85a2c]">*</span>
          </label>
          <BillSelect
            id={fieldId('category')}
            value={category}
            options={categories.map(([value, label]) => ({ value, label }))}
            className={selectClass}
            onChange={(value) => setCategory(value as BillCategory)}
          />
        </div>
        <div>
        <label className={labelClass} htmlFor={fieldId('amount')}>
            Amount (optional)
          </label>
          <input id={fieldId('amount')} type="number" inputMode="decimal" step="0.01" min={0} max={99999999.99} value={amount} onChange={(event) => setAmount(event.target.value)} className={fieldClass} placeholder="0.00" />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor={fieldId('due-date')}>
          Due date <span className="text-[#b85a2c]">*</span>
        </label>
        <input id={fieldId('due-date')} type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={fieldClass} />
      </div>

      <div className={`flex flex-wrap items-center gap-3 rounded-lg border px-4 py-3 ${variant === 'locked' ? 'border-[#DCE8E0] bg-[#F7FAF8]' : 'border-[#3B6B4E]/25 bg-[#3B6B4E]/[0.06]'}`}>
        <input id={fieldId('recurring')} type="checkbox" checked={isRecurring} onChange={(event) => setIsRecurring(event.target.checked)} className="size-4 rounded border-[#3B6B4E] text-[#3B6B4E] focus:ring-[#3B6B4E]" />
        <label htmlFor={fieldId('recurring')} className="text-sm font-medium text-[#2d4a38]">
          Recurring bill
        </label>
      </div>

      {isRecurring ? (
        <div>
          <label className={labelClass} htmlFor={fieldId('recurrence')}>
            Recurrence <span className="text-[#b85a2c]">*</span>
          </label>
          <BillSelect
            id={fieldId('recurrence')}
            value={recurrence}
            options={recurrences.map(([value, label]) => ({ value, label }))}
            className={selectClass}
            onChange={(value) => setRecurrence(value as BillRecurrence)}
          />
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor={fieldId('notes')}>
          Notes
        </label>
        <textarea
          id={fieldId('notes')}
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${fieldClass} min-h-[120px] resize-y`}
          placeholder="Optional reminders or account numbers (avoid sensitive data when possible)."
        />
      </div>

      <div className="border-t border-[#3B6B4E]/20 pt-5">
        <div className="flex flex-wrap gap-3">
          {onCancel ? (
            <button type="button" onClick={onCancel} className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E8E0D8] bg-white px-6 py-2.5 text-sm font-semibold text-[#5C6D5F] shadow-sm transition hover:bg-[#FDF8F4]">
              Cancel
            </button>
          ) : null}
          <button type="submit" disabled={isSaving} className={`inline-flex min-h-[44px] items-center justify-center rounded-lg px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:cursor-not-allowed disabled:opacity-60 ${variant === 'locked' ? 'bg-[#108135] hover:bg-[#0B722F]' : 'bg-[#3B6B4E] hover:bg-[#315C42]'}`}>
            {isSaving ? 'Saving...' : submitLabel ?? 'Add bill'}
          </button>
        </div>
      </div>
    </form>
  );
}
