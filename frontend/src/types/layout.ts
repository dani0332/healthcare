import type { ReactNode } from 'react';

export type RootLayoutProps = {
  children: ReactNode;
};

export type ProtectedShellProps = {
  children: ReactNode;
  hideNavigation?: boolean;
};

export type NavItem = {
  href: string;
  label: string;
  hint: string;
  section?: 'Daily care' | 'Planning & records' | 'People' | 'Settings';
};

export type ProfileOption = {
  id: string;
  label: string;
  description: string;
  badge?: string;
  photoUrl?: string | null;
};

export type CookieConsentChoice = 'accepted' | 'dismissed' | 'pending';
