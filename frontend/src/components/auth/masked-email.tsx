'use client';

import { useEffect, useState } from 'react';
import { readVerificationEmail } from '@/lib/mask-email';

/**
 * "We sent a 6-digit code to j***@example.com."
 *
 * A client island inside an otherwise server-rendered panel, because the address is held in
 * `sessionStorage` rather than put in the URL. Renders the neutral wording first and swaps
 * in the address after mount, so the sentence is never half-written and the server and the
 * first client render agree.
 */
export function MaskedVerificationEmail() {
  const [masked, setMasked] = useState('');

  useEffect(() => {
    setMasked(readVerificationEmail());
  }, []);

  return (
    <>
      We sent a 6-digit code to{' '}
      {masked ? <strong className="font-semibold text-[#1A2E22]">{masked}</strong> : 'your inbox'}. Enter it to finish
      signing in.
    </>
  );
}
