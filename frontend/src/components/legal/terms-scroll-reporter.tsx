'use client';

import { useEffect } from 'react';

export function TermsScrollReporter() {
  useEffect(() => {
    if (window.parent === window) return;

    let reported = false;
    const reportAtBottom = () => {
      const documentHeight = document.documentElement.scrollHeight;
      const atBottom = window.scrollY + window.innerHeight >= documentHeight - 24;
      if (!reported && atBottom) {
        reported = true;
        window.parent.postMessage({ type: 'wellunacare:terms-read' }, window.location.origin);
      }
    };

    window.addEventListener('scroll', reportAtBottom, { passive: true });
    window.addEventListener('resize', reportAtBottom);
    reportAtBottom();
    return () => {
      window.removeEventListener('scroll', reportAtBottom);
      window.removeEventListener('resize', reportAtBottom);
    };
  }, []);

  return null;
}
