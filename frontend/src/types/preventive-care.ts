export type PreventiveCareItem = {
  id: string;
  profileId: string;
  profileName: string | null;
  careType: string;
  lastCompletedDate: string | null;
  recommendedIntervalMonths: number;
  nextDueDate: string | null;
  providerName: string | null;
  providerPhone: string | null;
  providerAddress: string | null;
  snoozedUntil: string | null;
  notes: string | null;
  isActive: boolean;
  isSeeded: boolean;
  createdAt: string;
  updatedAt: string;
};

export type PreventiveCareStatus = 'overdue' | 'due-soon' | 'up-to-date' | 'snoozed' | 'unknown';

export type PreventiveCareCreateInput = {
  profileId: string;
  careType: string;
  recommendedIntervalMonths: number;
  lastCompletedDate?: string | null;
  providerName?: string | null;
  providerPhone?: string | null;
  providerAddress?: string | null;
  notes?: string | null;
};

export type PreventiveCareUpdateInput = Partial<PreventiveCareCreateInput>;

export type PreventiveCareAlertQuery = {
  profileId: string;
  windowDays?: number;
};
