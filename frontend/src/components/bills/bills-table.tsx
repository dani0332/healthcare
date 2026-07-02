import { BILL_BUCKET_CLASSES, BILL_BUCKET_LABELS, BILL_CATEGORY_LABELS, BILL_RECURRENCE_LABELS, formatBillCurrency, formatBillDate, getBillBucket } from '@/lib/bills';
import type { BillRecord } from '@/types/bills';
import { BillRowActions } from './bill-row-actions';

export function BillsTable({ bills, onEditBill }: { bills: BillRecord[]; onEditBill: (bill: BillRecord) => void }) {
  const rows = [...bills].sort((a, b) => new Date(b.due_date).getTime() - new Date(a.due_date).getTime());
  const now = new Date();
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left text-sm">
        <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]"><tr><th className="px-5 py-3">Bill</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Amount</th><th className="px-4 py-3">Due date</th><th className="px-4 py-3">Recurrence</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr></thead>
        <tbody className="divide-y divide-[#E8E0D8]">{rows.map((bill) => {
          const statusBucket = getBillBucket(bill, now);
          return <tr key={bill.id} className="align-top hover:bg-[#FDF8F4]"><td className="px-5 py-4"><span className="font-semibold text-[#1A2E22]">{bill.name}</span>{bill.notes ? <span className="mt-1 block max-w-[240px] truncate text-xs text-[#8A9A8D]">{bill.notes}</span> : null}</td><td className="px-4 py-4 text-[#5C6D5F]">{BILL_CATEGORY_LABELS[bill.category]}</td><td className="px-4 py-4 font-semibold text-[#1A2E22]">{formatBillCurrency(bill.amount)}</td><td className="px-4 py-4 text-[#5C6D5F]">{formatBillDate(bill.due_date)}</td><td className="px-4 py-4 text-[#5C6D5F]">{bill.is_recurring && bill.recurrence ? BILL_RECURRENCE_LABELS[bill.recurrence] : 'One-time'}</td><td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${BILL_BUCKET_CLASSES[statusBucket]}`}>{BILL_BUCKET_LABELS[statusBucket]}</span></td><td className="px-5 py-4"><BillRowActions billId={bill.id} status={bill.status} onEdit={() => onEditBill(bill)} /></td></tr>;
        })}</tbody>
      </table></div>
    </div>
  );
}
