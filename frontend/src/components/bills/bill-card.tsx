import { BILL_BUCKET_LABELS, BILL_CATEGORY_LABELS, BILL_RECURRENCE_LABELS, formatBillCurrency, formatBillDate } from '@/lib/bills';
import type { BillBucket, BillRecord } from '@/types/bills';
import { BillRowActions } from './bill-row-actions';

export function BillCard({ bill, variant }: { bill: BillRecord; variant: BillBucket }) {
  const border =
    variant === 'overdue'
      ? 'border-[#c45c4a]/40 bg-[#fdf4f2]/60'
      : variant === 'dueSoon'
        ? 'border-[#F2A97E]/45 bg-[#F2A97E]/10'
        : variant === 'upcoming'
          ? 'border-[#7BAE8A]/35 bg-[#7BAE8A]/[0.07]'
          : 'border-[#7BAE8A]/20 bg-[#f6faf7]';

  return (
    <li className={`rounded-xl border px-4 py-4 shadow-sm ${border} ${variant === 'paid' ? 'opacity-80' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {variant === 'paid' || variant === 'overdue' || variant === 'dueSoon' || variant === 'upcoming' ? (
              <span className="rounded-full border border-[#7BAE8A]/35 bg-white px-2 py-0.5 text-xs font-semibold text-[#45785A]">
                {BILL_BUCKET_LABELS[variant]}
              </span>
            ) : null}
            <h3 className="font-semibold text-[#1a2e22]">{bill.name}</h3>
            <span className="rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/15 px-2 py-0.5 text-xs font-semibold text-[#8b4a24]">
              {BILL_CATEGORY_LABELS[bill.category]}
            </span>
            {bill.is_recurring && bill.recurrence ? (
              <span className="rounded-full border border-[#7BAE8A]/40 bg-[#7BAE8A]/12 px-2 py-0.5 text-xs font-semibold text-[#45785A]">
                Recurring - {BILL_RECURRENCE_LABELS[bill.recurrence]}
              </span>
            ) : null}
          </div>
          <p className="mt-2 text-lg font-bold text-[#2d4a38]">{formatBillCurrency(bill.amount)}</p>
          <p className="mt-1 text-sm text-[#5c6d5f]">Due {formatBillDate(bill.due_date)}</p>
          {bill.notes?.trim() ? <p className="mt-2 line-clamp-2 text-sm text-[#5c6d5f]">{bill.notes}</p> : null}
        </div>
        <BillRowActions billId={bill.id} status={bill.status} />
      </div>
    </li>
  );
}
