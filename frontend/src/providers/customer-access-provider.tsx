'use client';

import { createContext, useContext, useMemo } from 'react';
import type { CustomerAccess } from '@/lib/customer-access';

/**
 * Carries the server-resolved customer access flags to the client components that render the
 * public site's entry points — the header, the landing hero, and the sign-in and sign-up
 * pages.
 *
 * The default below matches the backend registry's defaults and only applies if a component
 * renders outside the provider, which in practice means a test or a stray import.
 */
const CustomerAccessContext = createContext<CustomerAccess>({
  signInEnabled: true,
  registrationEnabled: true,
  waitlistEnabled: true,
});

export function CustomerAccessProvider({ value, children }: { value: CustomerAccess; children: React.ReactNode }) {
  // The object arrives fresh from the server on every render of the layout; memoising on its
  // fields keeps consumers from re-rendering when only the identity changed.
  const memoised = useMemo(
    () => value,
    [value.signInEnabled, value.registrationEnabled, value.waitlistEnabled],
  );

  return <CustomerAccessContext.Provider value={memoised}>{children}</CustomerAccessContext.Provider>;
}

export function useCustomerAccess() {
  return useContext(CustomerAccessContext);
}
