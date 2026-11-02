'use client';

import { createContext, useContext } from 'react';

/**
 * Opens the one Contact Support dialog.
 *
 * The dialog is mounted once by the protected shell, because it carries the signed-in
 * person's name and address and there should only ever be one of it on screen. Anything
 * deeper in the tree that offers support — the Caregiver Guide's "Still need help?" card, for
 * instance — asks for it through here rather than rendering a second copy or, as the guide
 * used to, linking somewhere else entirely.
 *
 * Defaults to a no-op so a component rendered outside the shell (a test, a story) does not
 * crash; it simply has no dialog to open.
 */
const SupportModalContext = createContext<{ openSupportModal: () => void }>({
  openSupportModal: () => {},
});

export const SupportModalProvider = SupportModalContext.Provider;

export function useSupportModal() {
  return useContext(SupportModalContext);
}
