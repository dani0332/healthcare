import type { BillBucket, BillCategory, BillRecurrence, BillRecord } from '@/types/bills';

export const BILL_CATEGORY_LABELS: Record<BillCategory, string> = {
  insurance: 'Insurance',
  prescription: 'Prescription',
  utility: 'Utility',
  medical: 'Medical',
  subscription: 'Subscription',
  other: 'Other',
};

export const BILL_RECURRENCE_LABELS: Record<BillRecurrence, string> = {
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
};

export const BILL_BUCKET_LABELS: Record<BillBucket, string> = {
  paid: 'Paid',
  overdue: 'Past due',
  dueSoon: 'Due soon',
  upcoming: 'Upcoming',
};

export const BILL_BUCKET_CLASSES: Record<BillBucket, string> = {
  paid: 'bg-[#EBF4EE] text-[#315C42]',
  overdue: 'bg-[#FDF4F2] text-[#9B4336]',
  dueSoon: 'bg-[#FFF4E8] text-[#8B4A24]',
  upcoming: 'bg-[#EEF5FB] text-[#426A88]',
};

function parseLocalDate(isoDate: string) {
  return new Date(`${isoDate}T12:00:00`);
}

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function getBillBucket(bill: Pick<BillRecord, 'status' | 'due_date'>, ref: Date): BillBucket {
  const startToday = startOfDay(ref);
  const dueDate = parseLocalDate(bill.due_date);

  if (bill.status === 'paid') {
    return 'paid';
  }

  if (bill.status === 'overdue' || dueDate < startToday) {
    return 'overdue';
  }

  const diffDays = Math.floor((dueDate.getTime() - startToday.getTime()) / 86400000);
  if (diffDays >= 0 && diffDays <= 7) {
    return 'dueSoon';
  }

  return 'upcoming';
}

export function formatBillCurrency(amount: number | null) {
  if (amount == null || Number.isNaN(amount)) {
    return '-';
  }

  return new Intl.NumberFormat(undefined, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatBillDate(isoDate: string) {
  const parsed = parseLocalDate(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }

  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function isInCalendarMonth(isoDate: string, ref: Date) {
  const parsed = parseLocalDate(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return false;
  }

  return parsed.getFullYear() === ref.getFullYear() && parsed.getMonth() === ref.getMonth();
}
