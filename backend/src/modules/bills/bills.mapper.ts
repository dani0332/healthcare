import { BillEntity } from './entities/bill.entity';
import { BillStatus } from '../shared/enums/domain.enums';
import { S3StorageService } from '../storage/storage.service';

export type BillResponse = {
  id: string;
  profile_id: string;
  name: string;
  category: string;
  amount: number | null;
  due_date: string;
  is_recurring: boolean;
  recurrence: string | null;
  status: string;
  notes: string | null;
  paid_date: string | null;
  receipt_name: string | null;
  receipt_mime_type: string | null;
  receipt_size: number | null;
  receipt_url: string | null;
  created_at: string;
  updated_at: string;
};

function toNumber(value: string | number | null) {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  const parsed = Number.parseFloat(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function toDateOnly(value: string | Date) {
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }

  return value.toISOString().slice(0, 10);
}

export function mapBillEntity(bill: BillEntity, storageService?: S3StorageService): BillResponse {
  const dueDate = toDateOnly(bill.dueDate);
  const today = new Date().toISOString().slice(0, 10);
  const status = bill.status === BillStatus.DUE && dueDate < today ? BillStatus.OVERDUE : bill.status;

  return {
    id: bill.id,
    profile_id: bill.profileId,
    name: bill.name,
    category: bill.category,
    amount: toNumber(bill.amount),
    due_date: dueDate,
    is_recurring: bill.isRecurring,
    recurrence: bill.recurrence,
    status,
    notes: bill.notes,
    paid_date: bill.paidDate ? toDateOnly(bill.paidDate) : null,
    receipt_name: bill.receiptFilename,
    receipt_mime_type: bill.receiptMimeType,
    receipt_size: bill.receiptSize ? Number(bill.receiptSize) : null,
    receipt_url: bill.receiptKey && storageService?.isConfigured() ? storageService.buildPrivateImageUrl(bill.receiptKey) : null,
    created_at: bill.createdAt.toISOString(),
    updated_at: bill.updatedAt.toISOString(),
  };
}
