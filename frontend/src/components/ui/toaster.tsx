'use client';

import { Toaster } from 'sonner';

export function AppToaster() {
  return (
    <Toaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        className:
          'rounded-[14px] border border-[#e8e0d8] bg-[#fffdfb] text-[#1a2e22] shadow-[0_18px_40px_rgba(26,46,34,0.12)]',
        descriptionClassName: 'text-[#5c6d5f]',
      }}
    />
  );
}
