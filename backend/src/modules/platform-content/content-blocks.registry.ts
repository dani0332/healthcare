/**
 * The content slots an admin may edit.
 *
 * Same contract as settings and flags: slugs are code-owned, bodies are data. A page renders
 * its slug's published body when one exists and falls back to the copy shipped in the
 * component otherwise — so an unseeded environment still shows a complete site, and clearing
 * a block never leaves a blank page.
 */

export type ContentBlockDefinition = {
  slug: string;
  group: string;
  title: string;
  description: string;
  /** Where this appears, so an editor knows what they are about to change. */
  location: string;
  /** Legal copy: publishing it changes the terms users are held to. */
  legal?: boolean;
};

export const CONTENT_BLOCK_DEFINITIONS: ContentBlockDefinition[] = [
  {
    slug: 'legal.terms',
    group: 'Legal',
    title: 'Terms of Service',
    description: 'The full terms users accept at sign-up.',
    location: '/terms',
    legal: true,
  },
  {
    slug: 'legal.privacy',
    group: 'Legal',
    title: 'Privacy Policy',
    description: 'How Welluna collects, uses, and protects personal and health information.',
    location: '/privacy',
    legal: true,
  },
  {
    slug: 'legal.hipaa',
    group: 'Legal',
    title: 'HIPAA Notice',
    description: 'Notice of privacy practices for protected health information.',
    location: '/hipaa',
    legal: true,
  },
  {
    slug: 'legal.baa',
    group: 'Legal',
    title: 'Business Associate Agreement',
    description: 'The BAA offered to covered entities.',
    location: '/baa',
    legal: true,
  },
  {
    slug: 'legal.accessibility',
    group: 'Legal',
    title: 'Accessibility Statement',
    description: 'Welluna’s accessibility commitments and conformance level.',
    location: '/accessibility',
    legal: true,
  },
  {
    slug: 'marketing.security',
    group: 'Marketing',
    title: 'Security page',
    description: 'How data is protected: encryption, access control, auditing.',
    location: '/security',
  },
  {
    slug: 'marketing.about',
    group: 'Marketing',
    title: 'About page',
    description: 'Who Welluna is for and why it exists.',
    location: '/about',
  },
  {
    slug: 'marketing.careers',
    group: 'Marketing',
    title: 'Careers page',
    description: 'Open roles and how to apply.',
    location: '/careers',
  },
  {
    slug: 'marketing.pricing_note',
    group: 'Marketing',
    title: 'Pricing page note',
    description: 'The explanatory copy under the plan cards. Plan names and prices are edited under Plans.',
    location: '/pricing',
  },
  {
    slug: 'app.dashboard_notice',
    group: 'In-app',
    title: 'Dashboard notice',
    description: 'An optional banner at the top of every signed-in dashboard. Leave empty to show nothing.',
    location: 'Dashboard',
  },
];

const BY_SLUG = new Map(CONTENT_BLOCK_DEFINITIONS.map((definition) => [definition.slug, definition]));

export function getContentBlockDefinition(slug: string) {
  return BY_SLUG.get(slug);
}

export function isKnownContentSlug(slug: string) {
  return BY_SLUG.has(slug);
}
