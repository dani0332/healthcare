export type BillCategory = 'insurance' | 'prescription' | 'utility' | 'medical' | 'subscription' | 'other';
export type BillRecurrence = 'weekly' | 'monthly' | 'quarterly' | 'annually';
export type BillStatus = 'due' | 'paid' | 'overdue';

export type BillRecord = {
  id: string;
  profile_id: string;
  name: string;
  category: BillCategory;
  amount: number | null;
  due_date: string;
  is_recurring: boolean;
  recurrence: BillRecurrence | null;
  status: BillStatus;
  notes: string | null;
  paid_date: string | null;
  receipt_name: string | null;
  receipt_mime_type: string | null;
  receipt_size: number | null;
  receipt_url: string | null;
  created_at: string;
  updated_at: string;
};

export type BillQuery = {
  profileId?: string;
};

export type BillCreateInput = {
  profileId: string;
  name: string;
  category: BillCategory;
  amount?: string;
  dueDate: string;
  isRecurring?: boolean;
  recurrence?: BillRecurrence | null;
  notes?: string;
};

export type BillUpdateInput = Partial<BillCreateInput>;

export type BillStatusUpdateInput = {
  billId: string;
  status: BillStatus;
  paidDate?: string | null;
};

export type BillBucket = 'paid' | 'overdue' | 'dueSoon' | 'upcoming';
