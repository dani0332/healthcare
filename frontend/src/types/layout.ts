import type { ReactNode } from 'react';

export type RootLayoutProps = {
  children: ReactNode;
};

export type ProtectedShellProps = {
  children: ReactNode;
};

export type NavItem = {
  href: string;
  label: string;
  hint: string;
};

export type ProfileOption = {
  id: string;
  label: string;
  description: string;
  badge?: string;
  photoUrl?: string | null;
};

export type CookieConsentChoice = 'accepted' | 'dismissed' | 'pending';
