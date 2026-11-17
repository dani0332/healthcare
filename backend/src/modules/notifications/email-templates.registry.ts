/**
 * The email vocabulary.
 *
 * **Template keys and placeholders are code-owned; the words are data.** An admin can
 * rewrite any copy in the console, but cannot invent a template the application never
 * sends, and cannot remove a placeholder the sending code depends on — a verification email
 * without its code is not a style choice, it is an account nobody can activate.
 *
 * That split is the same one `admin-permissions.ts` makes, for the same reason: the thing
 * the code reasons about stays in the code, and the thing a human wants to change stays
 * editable without a deploy.
 *
 * Adding a template means: add an entry here with its defaults and placeholders, call
 * `EmailTemplateService.render` with that key from the sending method, and the admin
 * console picks it up with no further work.
 */

export type EmailTemplatePlaceholder = {
  /** Written as `{{token}}` in the copy. */
  token: string;
  description: string;
  /**
   * Whether the email is meaningless without it. A required placeholder may not be removed
   * from the fields that carry it.
   */
  required: boolean;
};

export type EmailTemplateContent = {
  subject: string;
  heading: string;
  intro: string;
  actionText: string;
  footerNote: string;
  preheader?: string;
  greeting?: string;
  sections?: Array<{ heading?: string; body: string }>;
  signOff?: string[];
  legalNote?: string;
};

export type EmailTemplateDefinition = {
  key: string;
  label: string;
  group: string;
  description: string;
  /** When this email goes out, in plain words, for the admin editing it. */
  trigger: string;
  placeholders: EmailTemplatePlaceholder[];
  defaults: EmailTemplateContent;
};

const SIGN_OFF = ['Take care,', 'The Welluna Team'];

export const EMAIL_TEMPLATE_DEFINITIONS: EmailTemplateDefinition[] = [
  {
    key: 'email_verification',
    label: 'Email verification',
    group: 'Account',
    description: 'Carries the six-digit code that activates a new account.',
    trigger: 'Immediately after someone registers, and again whenever they ask for a new code.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
      { token: 'code', description: 'The six-digit verification code.', required: true },
    ],
    defaults: {
      subject: 'Welluna - Verify your email',
      heading: 'Verify your email',
      preheader: 'Your Welluna verification code is inside.',
      greeting: 'Hi {{name}},',
      intro:
        'Enter the code below to activate your Welluna account. It expires in 15 minutes, and you can request a new one from the verification screen at any time.',
      actionText: 'Verify email',
      footerNote: 'Your verification code is {{code}}.',
      signOff: SIGN_OFF,
      legalNote: 'You received this because this address was used to register a Welluna account.',
    },
  },
  {
    key: 'login_verification',
    label: 'Sign-in code',
    group: 'Account',
    description: 'The code required to finish signing in when a login challenge is raised.',
    trigger: 'When signing in needs a second step, and on every resend.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
      { token: 'code', description: 'The six-digit sign-in code.', required: true },
    ],
    defaults: {
      subject: 'Welluna - Your sign-in code',
      heading: 'Finish signing in',
      preheader: 'Your Welluna sign-in code is inside.',
      greeting: 'Hi {{name}},',
      intro: 'Enter the code below to finish signing in. It expires shortly, and can only be used once.',
      actionText: 'Continue signing in',
      footerNote: 'Your sign-in code is {{code}}.',
      sections: [
        {
          heading: 'Did not try to sign in?',
          body: 'Someone may have your password. Change it as soon as you can, and turn on two-factor authentication from Settings.',
        },
      ],
      signOff: SIGN_OFF,
      legalNote: 'You received this because a sign-in to Welluna was attempted with this address.',
    },
  },
  {
    key: 'password_reset',
    label: 'Password reset',
    group: 'Account',
    description: 'The link that lets someone set a new password.',
    trigger: 'When someone asks to reset their password from the sign-in screen.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
    ],
    defaults: {
      subject: 'Welluna - Reset your password',
      heading: 'Reset your password',
      preheader: 'A link to set a new Welluna password.',
      greeting: 'Hi {{name}},',
      intro:
        'Use the button below to choose a new password. The link expires shortly, and opening it is the only way to complete the reset.',
      actionText: 'Set a new password',
      footerNote: 'If the button does not work, copy the link from your browser bar after opening it.',
      sections: [
        {
          heading: 'Did not ask for this?',
          body: 'You can ignore this email and your password stays as it is. Nothing changes until the link is opened.',
        },
      ],
      signOff: SIGN_OFF,
      legalNote: 'You received this because a password reset was requested for this address.',
    },
  },
  {
    key: 'password_changed',
    label: 'Password changed',
    group: 'Account',
    description: 'Confirms a password change, so an unexpected one is noticed.',
    trigger: 'Immediately after a password is successfully changed.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
    ],
    defaults: {
      subject: 'Welluna - Your password was changed',
      heading: 'Your password was changed',
      preheader: 'Confirming a change to your Welluna password.',
      greeting: 'Hi {{name}},',
      intro: 'Your Welluna password was just changed. If that was you, there is nothing to do.',
      actionText: 'Open Welluna',
      footerNote: 'Keeping this email is a record of when the change happened.',
      sections: [
        {
          heading: 'Was this not you?',
          body: 'Reset your password straight away and contact support. Someone else may have had access to your account.',
        },
      ],
      signOff: SIGN_OFF,
      legalNote: 'You received this because your Welluna password changed.',
    },
  },
  {
    key: 'care_circle_invite',
    label: 'Caregiver invitation',
    group: 'Care circle',
    description: 'Invites someone to help manage a care profile.',
    trigger: 'When a profile owner or admin invites a caregiver.',
    placeholders: [
      { token: 'inviterName', description: 'Who sent the invitation.', required: false },
      { token: 'profileName', description: 'The care profile being shared.', required: false },
      { token: 'roleLabel', description: 'The access level offered, e.g. Editor.', required: false },
    ],
    defaults: {
      subject: '{{inviterName}} invited you to Welluna',
      heading: 'Join a care circle on Welluna',
      preheader: '{{inviterName}} invited you to help with {{profileName}}.',
      intro:
        '{{inviterName}} has invited you to help care for {{profileName}} on Welluna, as {{roleLabel}}. Accepting gives you access to the information that role allows.',
      actionText: 'Accept invitation',
      footerNote: 'The invitation expires after a while. Ask {{inviterName}} to send another if it does.',
      signOff: SIGN_OFF,
      legalNote: 'You received this because someone invited this address to a Welluna care circle.',
    },
  },
  {
    key: 'waitlist_confirmation',
    label: 'Waitlist confirmation',
    group: 'Marketing',
    description: 'Confirms a waitlist sign-up.',
    trigger: 'When someone joins the waitlist from the public site.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
    ],
    defaults: {
      subject: "Welluna - You're on the waitlist",
      heading: "You're on the Welluna waitlist",
      preheader: "Thanks for joining - we'll email you as soon as your spot is ready.",
      greeting: 'Hi {{name}},',
      intro:
        "Thanks for joining the Welluna waitlist. We'll email you as soon as your spot is ready - there's nothing else you need to do for now.",
      actionText: 'Visit Welluna',
      footerNote: "In the meantime, you're welcome to look around the site to see what we're building.",
      sections: [
        {
          heading: 'What happens next',
          body: "We're opening access in small groups so we can help each family get set up properly. You'll get an email from us the moment your spot is ready.",
        },
      ],
      signOff: SIGN_OFF,
      legalNote: 'You received this because this address was submitted on the Welluna waitlist form.',
    },
  },
  {
    key: 'appointment_reminder',
    label: 'Appointment reminder',
    group: 'Appointments',
    description: 'Reminds a caregiver about an upcoming visit.',
    trigger: 'Roughly 24 hours before a scheduled appointment.',
    placeholders: [
      { token: 'appointmentTitle', description: 'What the appointment is.', required: false },
      { token: 'profileName', description: 'Whose appointment it is.', required: false },
      { token: 'when', description: 'The date and time, already formatted.', required: true },
      { token: 'details', description: 'Doctor and location, where recorded.', required: false },
    ],
    defaults: {
      subject: 'Welluna - Appointment reminder',
      heading: 'Appointment reminder',
      preheader: '{{appointmentTitle}} is coming up on {{when}}.',
      intro: '{{appointmentTitle}} for {{profileName}} is scheduled for {{when}}. {{details}}',
      actionText: 'View appointment',
      footerNote: 'This reminder was sent approximately 24 hours before the scheduled appointment.',
      signOff: SIGN_OFF,
    },
  },
  {
    key: 'circle_member_paused',
    label: 'Care Circle access paused',
    group: 'Billing',
    description: 'Tells a Care Circle member that their access has been paused by a plan change.',
    trigger: 'When an account moves to a smaller plan and this member is over its allowance.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
      { token: 'accountHolder', description: 'Whose account it is, so they know who to ask.', required: true },
      { token: 'planName', description: 'The plan the account moved to.', required: false },
    ],
    defaults: {
      subject: 'Welluna - Your Care Circle access is paused',
      heading: 'Your access is paused for now',
      preheader: '{{accountHolder}} moved to the {{planName}} plan.',
      greeting: 'Hi {{name}},',
      // Three things, in this order, because this arrives unexpectedly: it is not about
      // you, nothing of yours is gone, and here is who can undo it.
      intro:
        "{{accountHolder}}'s Welluna account has moved to the {{planName}} plan, which includes fewer Care Circle members, so your access has been paused for now. You have not been removed and nothing you have added has been deleted. If {{accountHolder}} moves back to a larger plan, your access returns straight away.",
      actionText: 'Go to Welluna',
      footerNote: 'If you think this is a mistake, ask {{accountHolder}} — only they can change who is active.',
    },
  },
  {
    key: 'trial_ending',
    label: 'Free trial ending',
    group: 'Billing',
    description: 'Warns that a free trial is about to become a charge.',
    trigger: 'Three days before a free trial converts.',
    placeholders: [
      { token: 'name', description: "The recipient's first name, or an empty string.", required: false },
      { token: 'planName', description: 'The plan on trial.', required: false },
      { token: 'when', description: 'The date the trial ends, already formatted.', required: true },
    ],
    defaults: {
      subject: 'Welluna - Your free trial ends {{when}}',
      heading: 'Your free trial is ending',
      preheader: 'Your {{planName}} trial ends on {{when}}.',
      greeting: 'Hi {{name}},',
      intro:
        'Your {{planName}} free trial ends on {{when}}. If you would like to carry on, there is nothing to do — your subscription will continue and billing starts that day.',
      actionText: 'Review your subscription',
      footerNote: 'You can change or cancel your plan at any time before that date from your settings.',
      sections: [
        {
          heading: 'If you would rather not continue',
          body: 'Cancel from your settings before the trial ends and you will not be charged. Your care records stay in your account either way.',
        },
      ],
      signOff: SIGN_OFF,
      legalNote: 'You received this because a free trial is active on this Welluna account.',
    },
  },
];

const DEFINITIONS_BY_KEY = new Map(EMAIL_TEMPLATE_DEFINITIONS.map((definition) => [definition.key, definition]));

export function getEmailTemplateDefinition(key: string) {
  return DEFINITIONS_BY_KEY.get(key);
}

export const EMAIL_TEMPLATE_KEYS = EMAIL_TEMPLATE_DEFINITIONS.map((definition) => definition.key);

/** The fields an admin may edit. Anything outside this list is not template copy. */
export const EDITABLE_TEMPLATE_FIELDS = [
  'subject',
  'heading',
  'preheader',
  'greeting',
  'intro',
  'actionText',
  'footerNote',
  'legalNote',
] as const;

/**
 * Which placeholders a piece of copy still contains.
 *
 * Used to refuse a save that drops a required one — the check has to look across every
 * field together, because moving `{{code}}` from the footer into the intro is a legitimate
 * edit while deleting it entirely is not.
 */
export function collectPlaceholders(content: EmailTemplateContent): Set<string> {
  const haystack = [
    content.subject,
    content.heading,
    content.preheader,
    content.greeting,
    content.intro,
    content.actionText,
    content.footerNote,
    content.legalNote,
    ...(content.sections ?? []).flatMap((section) => [section.heading ?? '', section.body]),
    ...(content.signOff ?? []),
  ]
    .filter(Boolean)
    .join('\n');

  const found = new Set<string>();
  for (const match of haystack.matchAll(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g)) {
    found.add(match[1]);
  }
  return found;
}
