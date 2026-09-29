/**
 * The feature flag catalog.
 *
 * As with settings and permissions, the flags themselves are code-owned and only their
 * on/off state is data. A flag that has never been touched has no row, and `defaultEnabled`
 * is the live answer.
 *
 * Flags here are operational switches — "is this capability available on the platform" —
 * not per-user experiments. Anything needing per-user targeting belongs in a different
 * mechanism, and this one should not be stretched to fit it.
 */

export type FeatureFlagDefinition = {
  key: string;
  group: string;
  label: string;
  description: string;
  defaultEnabled: boolean;
  /** What users see or lose when this is switched off. Shown as a warning in the console. */
  impact: string;
};

export const FEATURE_FLAG_DEFINITIONS: FeatureFlagDefinition[] = [
  {
    key: 'ai_assistant',
    group: 'Features',
    label: 'AI assistant',
    description: 'The "Ask" assistant that answers questions about a care profile.',
    defaultEnabled: true,
    impact: 'Ask returns a "temporarily unavailable" message. Existing conversations stay readable.',
  },
  {
    key: 'care_feed_realtime',
    group: 'Features',
    label: 'Real-time care feed',
    description: 'WebSocket delivery for care circle notes and typing indicators.',
    defaultEnabled: true,
    impact: 'The care feed still works, but updates only appear on refresh.',
  },
  {
    key: 'public_well_wishes',
    group: 'Features',
    label: 'Public well wishes',
    description: 'Lets visitors leave a message on a shared care circle page.',
    defaultEnabled: true,
    impact: 'The public submission form is hidden. Existing wishes stay visible.',
  },
  {
    key: 'qr_emergency_card',
    group: 'Features',
    label: 'LunaTag emergency card',
    description: 'The scannable emergency card for first responders.',
    defaultEnabled: true,
    impact: 'Scanning an existing card shows an unavailable page. Turning this off hides emergency medical information from responders.',
  },
  {
    key: 'medication_import',
    group: 'Features',
    label: 'Medication CSV import',
    description: 'Bulk import of medications from a spreadsheet.',
    defaultEnabled: true,
    impact: 'The import wizard is hidden; medications can still be added one at a time.',
  },
  {
    key: 'preventive_care',
    group: 'Features',
    label: 'Preventive care tracking',
    description: 'Screening reminders based on age and sex.',
    defaultEnabled: true,
    impact: 'The preventive care section is hidden and its alerts stop appearing.',
  },
  // --- Customer access -----------------------------------------------------
  //
  // These three decide whether the product is open to the public or in pre-launch. They are
  // flags rather than build-time constants because the answer differs per environment and
  // changes on a business decision, not a deploy: staging stays open for testing while
  // production runs waitlist-only until launch day.
  //
  // Each is enforced in the API as well as the UI — see `AuthController` and
  // `WaitlistService`. Hiding a button is a courtesy; the endpoint refusing is the control.
  {
    key: 'customer_sign_in',
    group: 'Customer access',
    label: 'Customer sign-in',
    description: 'Lets customers sign in to the app. Turn off during a pre-launch or waitlist phase.',
    defaultEnabled: true,
    impact:
      'The Sign in link disappears from the website and /auth/login refuses every attempt. Admin console sign-in is unaffected.',
  },
  {
    key: 'customer_registration',
    group: 'Customer access',
    label: 'Customer registration',
    description: 'Lets new customers create an account.',
    defaultEnabled: true,
    impact: 'The Get started button disappears and /auth/register refuses new accounts. Existing accounts are untouched.',
  },
  {
    key: 'customer_waitlist',
    group: 'Customer access',
    label: 'Waitlist sign-ups',
    description: 'Lets visitors join the launch waitlist from the website.',
    defaultEnabled: true,
    impact: 'The waitlist form is hidden and submissions are refused. Entries already collected are kept.',
  },
  {
    key: 'subscription_checkout',
    group: 'Billing',
    label: 'Subscription checkout',
    description: 'Lets users start a paid plan through Stripe.',
    defaultEnabled: true,
    impact: 'Checkout is refused. Existing subscriptions continue to bill and renew normally.',
  },
  {
    key: 'entitlement_enforcement',
    group: 'Billing',
    label: 'Enforce plan limits',
    description:
      'Applies each plan’s profile, circle, medication, and storage limits. Turn off to let every account behave as unlimited.',
    defaultEnabled: true,
    impact: 'All plan limits stop applying. Accounts over their limit are never blocked.',
  },
];

const FLAGS_BY_KEY = new Map(FEATURE_FLAG_DEFINITIONS.map((definition) => [definition.key, definition]));

export function getFeatureFlagDefinition(key: string) {
  return FLAGS_BY_KEY.get(key);
}

export function isKnownFeatureFlag(key: string) {
  return FLAGS_BY_KEY.has(key);
}

export type FeatureFlagKey = string;
