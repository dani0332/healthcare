export type DashboardStatTone = 'sage' | 'amber' | 'slate' | 'blue';

export type DashboardStat = {
  label: string;
  value: string;
  detail: string;
  tone: DashboardStatTone;
};

export type DashboardAction = {
  href: string;
  label: string;
};
