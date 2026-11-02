import Link from 'next/link';
import { authRoutes } from '@/lib/routes';

/**
 * The way back to the dashboard from a section page.
 *
 * One component rather than the same markup pasted onto each page, because the pages that
 * had it had drifted into slightly different spacing and wording, and the ones that did not
 * have it left the sidebar as the only way out — which on a phone is behind a menu.
 *
 * Detail and edit pages are deliberately not given this: they already link back to their own
 * list, and two back links pointing different places is worse than one.
 */
export function BackToDashboard({ className = '' }: { className?: string }) {
  return (
    <p className={`mt-9 text-center ${className}`}>
      <Link href={authRoutes.dashboard} className="text-sm font-medium text-[#315C42] hover:underline">
        Back to dashboard
      </Link>
    </p>
  );
}
