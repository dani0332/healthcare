'use client';

import { toast } from 'sonner';
import { useDeleteBillMutation, useUpdateBillStatusMutation } from '@/store/api/billsApi';
import type { BillStatus } from '@/types/bills';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';

type BillRowActionsProps = {
  billId: string;
  status: BillStatus;
  onEdit?: () => void;
};

export function BillRowActions({ billId, status, onEdit }: BillRowActionsProps) {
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

  return <TableActionsMenu label="Bill actions" items={[
    ...(onEdit ? [{ label: 'Edit', onSelect: onEdit, disabled: isPending }] : []),
    ...(status === 'paid' ? [{ label: 'Mark as due', onSelect: handleMarkDue, disabled: isPending }] : [{ label: 'Mark as paid', onSelect: handleMarkPaid, disabled: isPending }]),
    { label: 'Delete', onSelect: handleDelete, disabled: isPending, destructive: true },
  ]} />;
}
