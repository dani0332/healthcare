'use client';

import { useEffect, useState } from 'react';
import type { BillCategory, BillCreateInput, BillRecurrence, BillRecord } from '@/types/bills';
import { BILL_CATEGORY_LABELS, BILL_RECURRENCE_LABELS } from '@/lib/bills';

const categories = Object.entries(BILL_CATEGORY_LABELS) as [BillCategory, string][];
const recurrences = Object.entries(BILL_RECURRENCE_LABELS) as [BillRecurrence, string][];

type BillFormProps = {
  profileId: string;
  isSaving?: boolean;
  bill?: BillRecord;
  submitLabel?: string;
  onSubmit: (data: BillCreateInput) => Promise<void> | void;
  onCancel?: () => void;
};

function initialAmount(bill?: BillRecord) {
  return bill?.amount == null ? '' : String(bill.amount);
}

export function BillForm({ profileId, isSaving = false, bill, submitLabel, onSubmit, onCancel }: BillFormProps) {
  const [name, setName] = useState(bill?.name ?? '');
  const [category, setCategory] = useState<BillCategory>(bill?.category ?? 'utility');
  const [amount, setAmount] = useState(initialAmount(bill));
  const [dueDate, setDueDate] = useState(bill?.due_date ?? '');
  const [isRecurring, setIsRecurring] = useState(Boolean(bill?.is_recurring));
  const [recurrence, setRecurrence] = useState<BillRecurrence>(bill?.recurrence ?? 'monthly');
  const [notes, setNotes] = useState(bill?.notes ?? '');

  const fieldClass =
    'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]';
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
        <label className={labelClass} htmlFor="bill-name">
          Bill name <span className="text-[#b85a2c]">*</span>
        </label>
        <input id="bill-name" required value={name} onChange={(event) => setName(event.target.value)} className={fieldClass} placeholder="e.g. Medicare Part B, Electric bill" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="bill-category">
            Category <span className="text-[#b85a2c]">*</span>
          </label>
          <select id="bill-category" value={category} onChange={(event) => setCategory(event.target.value as BillCategory)} className={fieldClass}>
            {categories.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="bill-amount">
            Amount (optional)
          </label>
          <input id="bill-amount" type="number" inputMode="decimal" step="0.01" min={0} max={99999999.99} value={amount} onChange={(event) => setAmount(event.target.value)} className={fieldClass} placeholder="0.00" />
        </div>
      </div>

      <div>
        <label className={labelClass} htmlFor="bill-due-date">
          Due date <span className="text-[#b85a2c]">*</span>
        </label>
        <input id="bill-due-date" type="date" required value={dueDate} onChange={(event) => setDueDate(event.target.value)} className={fieldClass} />
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#7BAE8A]/25 bg-[#7BAE8A]/[0.06] px-4 py-3">
        <input id="bill-recurring" type="checkbox" checked={isRecurring} onChange={(event) => setIsRecurring(event.target.checked)} className="size-4 rounded border-[#7BAE8A] text-[#7BAE8A] focus:ring-[#7BAE8A]" />
        <label htmlFor="bill-recurring" className="text-sm font-medium text-[#2d4a38]">
          Recurring bill
        </label>
      </div>

      {isRecurring ? (
        <div>
          <label className={labelClass} htmlFor="bill-recurrence">
            Recurrence <span className="text-[#b85a2c]">*</span>
          </label>
          <select id="bill-recurrence" value={recurrence} onChange={(event) => setRecurrence(event.target.value as BillRecurrence)} className={fieldClass}>
            {recurrences.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div>
        <label className={labelClass} htmlFor="bill-notes">
          Notes
        </label>
        <textarea
          id="bill-notes"
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          className={`${fieldClass} resize-y`}
          placeholder="Optional reminders or account numbers (avoid sensitive data when possible)."
        />
      </div>

      <div className="border-t border-[#7BAE8A]/20 pt-5">
        <div className="flex flex-wrap gap-3">
          {onCancel ? (
            <button type="button" onClick={onCancel} className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[#E8E0D8] bg-white px-6 py-2.5 text-sm font-semibold text-[#5C6D5F] shadow-sm transition hover:bg-[#FDF8F4]">
              Cancel
            </button>
          ) : null}
          <button type="submit" disabled={isSaving} className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#7BAE8A] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4A7A5C] disabled:cursor-not-allowed disabled:opacity-60">
            {isSaving ? 'Saving...' : submitLabel ?? 'Add bill'}
          </button>
        </div>
      </div>
    </form>
  );
}
