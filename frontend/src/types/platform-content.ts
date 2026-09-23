export type ContentBlock = {
  slug: string;
  group: string;
  title: string;
  description: string;
  location: string;
  /** Publishing this changes the terms users are held to. */
  legal: boolean;
  body: string;
  draftBody: string;
  status: 'draft' | 'published';
  hasUnpublishedChanges: boolean;
  publishedAt: string | null;
  updatedAt: string | null;
  updatedByEmail: string | null;
  /** True when the page is still rendering the copy shipped in the component. */
  usesFallback: boolean;
};

export type ContentBlocksResponse = {
  groups: { group: string; blocks: ContentBlock[] }[];
};

export type MedicationFrequencyRow = {
  key: string;
  label: string;
  times: string[];
  intervalUnit: 'day' | 'week' | 'month' | null;
  intervalCount: number | null;
  maxScheduleDays: number | null;
  schedulable: boolean;
  aliases: string[];
  isActive: boolean;
  sortOrder: number;
};

export type PreventiveRuleRow = {
  id: string;
  name: string;
  description: string;
  source: string;
  frequencyMonths: number;
  minAge: number;
  maxAge: number | null;
  sex: 'male' | 'female' | null;
  priority: 'essential' | 'recommended' | 'optional';
  isActive: boolean;
  sortOrder: number;
};

export type GuideDocument = {
  key: 'checklist' | 'resources';
  content: unknown[];
  usesFallback: boolean;
  updatedAt: string | null;
  updatedByEmail: string | null;
};

export type PlanLimits = {
  maxProfiles: number | null;
  maxCircleMembersPerProfile: number | null;
  maxMedicationsPerProfile: number | null;
  maxUpcomingAppointments: number | null;
  vitalsHistoryDays: number | null;
  storageBytes: number | null;
  aiMonthlyMessages: number | null;
};

export type AdminPlan = {
  key: string;
  name: string;
  tagline: string;
  monthlyPrice: number;
  annualPrice: number;
  annualTotal: number;
  highlighted: boolean;
  badge: string | null;
  features: string[];
  limits: PlanLimits;
  isPublic: boolean;
  sortOrder: number;
  updatedAt: string | null;
};
