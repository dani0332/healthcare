'use client';

import { toast } from 'sonner';
import { useDeleteBillMutation, useUpdateBillStatusMutation } from '@/store/api/billsApi';
import type { BillStatus } from '@/types/bills';

type BillRowActionsProps = {
  billId: string;
  status: BillStatus;
};

export function BillRowActions({ billId, status }: BillRowActionsProps) {
  const [updateBillStatus, { isLoading: isUpdating }] = useUpdateBillStatusMutation();
  const [deleteBill, { isLoading: isDeleting }] = useDeleteBillMutation();
  const isPending = isUpdating || isDeleting;

  async function handleMarkPaid() {
    try {
      await updateBillStatus({
        billId,
        status: 'paid',
        paidDate: new Date().toISOString().slice(0, 10),
      }).unwrap();
      toast.success('Bill marked as paid.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not update this bill.');
    }
  }

  async function handleMarkDue() {
    try {
      await updateBillStatus({
        billId,
        status: 'due',
        paidDate: null,
      }).unwrap();
      toast.success('Bill moved back to due.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not update this bill.');
    }
  }

  async function handleDelete() {
    if (!window.confirm('Delete this bill? This cannot be undone.')) {
      return;
    }

    try {
      await deleteBill(billId).unwrap();
      toast.success('Bill deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not delete this bill.');
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap justify-end gap-2">
        {(status === 'due' || status === 'overdue') && (
          <button type="button" onClick={handleMarkPaid} disabled={isPending} className="rounded-lg bg-[#7BAE8A] px-3 py-1.5 text-sm font-semibold text-white hover:bg-[#6a9e7a] disabled:opacity-60">
            Mark as Paid
          </button>
        )}
        {status === 'paid' && (
          <button type="button" onClick={handleMarkDue} disabled={isPending} className="rounded-lg border border-[#7BAE8A] bg-white px-3 py-1.5 text-sm font-semibold text-[#45785A] hover:bg-[#7BAE8A]/10 disabled:opacity-60">
            Mark as Due
          </button>
        )}
        <button type="button" onClick={handleDelete} disabled={isPending} className="rounded-lg border border-[#c45c4a]/35 bg-white px-3 py-1.5 text-sm font-semibold text-[#9b4336] hover:bg-[#fdf4f2] disabled:opacity-60">
          Delete
        </button>
      </div>
    </div>
  );
}
