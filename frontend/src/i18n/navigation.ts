import { createNavigation } from 'next-intl/navigation';
import { routing } from './routing';

/**
 * Locale-aware replacements for `next/link` and the navigation hooks.
 *
 * Public components must import `Link` from here rather than `next/link`, or a link clicked
 * on `/es/pricing` drops the visitor back into English without saying so.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
