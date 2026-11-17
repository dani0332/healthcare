'use client';

import { useEffect, useRef } from 'react';
import { ContactForm } from '@/components/landing/contact-form';

type Props = { open: boolean; onClose: () => void; name?: string; email?: string };

export function SupportContactModal({ open, onClose, name = '', email = '' }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    dialogRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleKeyDown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener('keydown', handleKeyDown); };
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-[#13251D]/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-6" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="support-dialog-title" className="max-h-[95vh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl outline-none sm:max-w-2xl sm:rounded-3xl">
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#E2E8E4] bg-white px-5 py-4 sm:px-7">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#108135]">Welluna support</p>
            <h2 id="support-dialog-title" className="mt-1 text-2xl font-semibold text-[#1A2E22]">Send us a message</h2>
            <p className="mt-1 text-sm leading-6 text-[#6C8175]">Fill out the form and we&apos;ll reply by email.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close support message" className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#DCE8E0] text-2xl leading-none text-[#5C6D5F] transition hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#108135]/20">×</button>
        </div>
        <div className="px-5 pb-6 sm:px-7 sm:pb-8">
          {/* Always opened from a signed-in session, so this one posts to the API and only
              reports success once the server has actually sent the mail. */}
          <ContactForm initialName={name} initialEmail={email} idPrefix="support-contact" delivery="api" />
        </div>
      </div>
    </div>
  );
}
