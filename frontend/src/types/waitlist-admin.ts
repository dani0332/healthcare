export const WAITLIST_STATUSES = ['pending', 'invited', 'converted', 'declined'] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export type WaitlistEntry = {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  status: WaitlistStatus;
  notes: string | null;
  joinedAt: string;
  invitedAt: string | null;
  statusUpdatedByEmail: string | null;
  updatedAt: string;
};

export type WaitlistStats = {
  total: number;
  byStatus: Record<WaitlistStatus, number>;
  joinedLast7Days: number;
  joinedLast30Days: number;
  latestJoinedAt: string | null;
};

export type WaitlistListResponse = {
  entries: WaitlistEntry[];
  /** Matches the active filter. `stats.total` is the whole list. */
  total: number;
  page: number;
  pageSize: number;
  stats: WaitlistStats;
};

export type WaitlistListQuery = {
  search?: string;
  status?: WaitlistStatus | 'all';
  page?: number;
  pageSize?: number;
  sort?: 'newest' | 'oldest' | 'name';
};

export const WAITLIST_STATUS_LABELS: Record<WaitlistStatus, string> = {
  pending: 'Waiting',
  invited: 'Invited',
  converted: 'Signed up',
  declined: 'Declined',
};
