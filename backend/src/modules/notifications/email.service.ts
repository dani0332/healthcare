import { Injectable, Logger } from '@nestjs/common';
import { getEnvironment } from '../../config/environment';

type AuthEmailInput = {
  to: string;
  name?: string | null;
  link: string;
  verificationCode?: string;
  subject: string;
  heading: string;
  intro: string;
  actionText: string;
  footerNote: string;
  /** Inbox preview line. Falls back to the intro when a caller has nothing better to say. */
  preheader?: string;
  /** e.g. "Hi Sara," - rendered above the intro. */
  greeting?: string;
  /** Extra titled paragraphs after the action, e.g. "Didn't expect this?". */
  sections?: Array<{ heading?: string; body: string }>;
  /** Sign-off lines, e.g. ['Take care,', 'The Welluna Team']. */
  signOff?: string[];
  /** Why this person is receiving the email. Rendered below the card, above the company line. */
  legalNote?: string;
  /**
   * SendGrid Unsubscribe Group id. Set only on emails the recipient may opt out of, which is why it
   * is per-send rather than global: suppressing a password reset or a verification code would lock
   * someone out of their account. When set, the footer offers SendGrid's hosted opt-out link.
   */
  unsubscribeGroupId?: number;
};

type CareCircleInviteInput = {
  to: string;
  inviteeName: string;
  inviterName: string;
  elderName: string;
  role: string;
  inviteUrl: string;
};

type AppointmentReminderInput = {
  to: string;
  recipientName: string | null;
  profileName: string;
  appointmentTitle: string;
  appointmentDate: Date;
  doctorName: string | null;
  location: string | null;
  appointmentUrl: string;
};

type TrialEndingInput = {
  to: string;
  recipientName: string | null;
  /** The stored plan key; capitalised for display by the sender. */
  planName: string;
  trialEndsAt: Date;
  /** Where to review or cancel — their own settings page. */
  billingUrl: string;
};

type LunaTagAccessInput = {
  to: string;
  recipientName: string | null;
  profileName: string;
  /** Already formatted in the owner's timezone by the caller — this service does no zone maths. */
  accessedAtLabel: string;
  /** Coarse device description derived from the user-agent, e.g. "an iPhone". */
  deviceLabel: string;
  /** The public /emergency/<token> link. Deliberately not a link to an authenticated screen. */
  emergencyUrl: string;
};

type ParsedSender = {
  email: string;
  name?: string;
};

const PLACEHOLDER_SENDGRID_KEY_PREFIX = 'YOUR_';
const PLACEHOLDER_SENDGRID_FROM = 'Welluna <verified-sender@yourdomain.com>';
const SENDGRID_MAIL_SEND_URL = 'https://api.sendgrid.com/v3/mail/send';
const WELLUNA_FROM_ADDRESS = 'Welluna <noreply@getwelluna.com>';
const WELLUNA_BRAND_NAME = 'Welluna';
const WELLUNA_LEGAL_NAME = 'Welluna, Inc.';
const WELLUNA_SITE = 'getwelluna.com';
const WELLUNA_SUPPORT_EMAIL = 'support@getwelluna.com';

/**
 * Mirrors the onboarding flow's design language (frontend/src/components/onboarding/onboarding-card.tsx
 * and concern-step.tsx), which is the current system - the warm cream palette these emails used
 * before belongs to the older screens. Hard-coded because the backend cannot import from the
 * frontend package, so a brand change has to be made in both places.
 */
const BRAND = {
  /** onboarding-card.tsx: bg-[#fbfbfa] - a cool near-white, not the legacy warm cream. */
  pageBg: '#FBFBFA',
  cardBg: '#FFFFFF',
  cardBorder: '#F0F1EF',
  /** The card's 1.7rem radius and its very soft lifted shadow. */
  cardRadius: '27px',
  cardShadow: '0 18px 40px rgba(26,46,34,0.04)',
  heading: '#1A2E22',
  body: '#5C6D5F',
  muted: '#718A7E',
  /** concern-step.tsx primary action, and its hover. */
  primary: '#108135',
  primaryDark: '#087A2F',
  /** The selected-option tint and the resting option border. */
  tint: '#E4F2E7',
  panelBorder: '#DFE5E1',
  /** onboarding-card.tsx footer rule. */
  divider: '#E8E0D8',
} as const;

const FONT_BODY = "'Inter','Segoe UI',Helvetica,Arial,sans-serif";
// The onboarding heading resolves to Inter too (globals.css sets --font-lora: var(--font-inter)),
// so headings differ from body by size, weight and tracking rather than by typeface.
const FONT_HEADING = FONT_BODY;

/** SendGrid substitutes this with the hosted opt-out URL for the send's `asm` group. */
const SENDGRID_UNSUBSCRIBE_URL_TAG = '<%asm_group_unsubscribe_raw_url%>';

/**
 * The notification copy addresses people by first name only. Falls back to the whole string when
 * there is no space to split on, which covers mononyms and the 'your care profile' placeholder.
 */
function firstName(value: string | null | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return null;
  }
  return trimmed.split(' ')[0] || trimmed;
}

/**
 * Email bodies interpolate names the user chose (profile names, inviter names), so they are
 * attacker-controlled strings landing in HTML. Escaped for both text nodes and quoted attributes.
 */
function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly env = getEnvironment();

  private hasRealSendgridKey() {
    return Boolean(this.env.sendgridApiKey) && !this.env.sendgridApiKey.startsWith(PLACEHOLDER_SENDGRID_KEY_PREFIX);
  }

  private getFromAddress() {
    // An explicitly configured sender always wins, so non-production environments can
    // use their own verified SendGrid sender. Falls back to the branded address
    // (what production runs with, since it configures no override).
      const candidate = this.env.sendgridFromEmail || this.env.mailFrom || WELLUNA_FROM_ADDRESS;

    if (!candidate) {
      return null;
    }

    if (candidate === PLACEHOLDER_SENDGRID_FROM) {
      return null;
    }

    return candidate;
  }

  private parseSender(value: string): ParsedSender | null {
    const trimmed = value.trim();
    const withName = trimmed.match(/^(.*?)<([^>]+)>$/);

    if (withName) {
      const name = withName[1]?.trim().replace(/^"|"$/g, '');
      const email = withName[2]?.trim();
      return email && email.includes('@') ? { email, ...(name ? { name } : {}) } : null;
    }

    return trimmed.includes('@') ? { email: trimmed } : null;
  }

  private buildHtmlEmail(input: AuthEmailInput) {
    const heading = escapeHtml(input.heading);
    const intro = escapeHtml(input.intro);
    const actionText = escapeHtml(input.actionText);
    const footerNote = escapeHtml(input.footerNote);
    const link = escapeHtml(input.link);
    const brandName = escapeHtml(this.env.appName || WELLUNA_BRAND_NAME);
    const preheader = escapeHtml(input.preheader ?? input.intro);
    const verificationCode = input.verificationCode?.trim();
    const year = new Date().getUTCFullYear();

    const paragraph = (text: string, paddingBottom: number) =>
      `<tr><td style="font-family:${FONT_BODY}; font-size:16px; line-height:1.7; color:${BRAND.body}; padding-bottom:${paddingBottom}px;">${text}</td></tr>`;

    // Table-based layout with inline styles: Outlook ignores flexbox and most of a <style> block, so
    // the nested-table shape below is what keeps the card intact there as well as in Gmail and Mail.
    // The shape follows OnboardingCard: wordmark above a soft-bordered white card on a near-white page.
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light only" />
<title>${heading}</title>
</head>
<body style="margin:0; padding:0; background:${BRAND.pageBg}; -webkit-font-smoothing:antialiased;">
  <div style="display:none; font-size:1px; line-height:1px; max-height:0; max-width:0; opacity:0; overflow:hidden;">${preheader}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.pageBg};">
    <tr>
      <td align="center" style="padding:40px 16px 48px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:640px; margin:0 auto;">
          <tr>
            <td style="padding:0 2px 40px; font-family:${FONT_HEADING}; font-size:22px; font-weight:700; letter-spacing:-0.03em; color:${BRAND.primary};">${brandName}</td>
          </tr>
          <tr>
            <td style="background:${BRAND.cardBg}; border:1px solid ${BRAND.cardBorder}; border-radius:${BRAND.cardRadius}; box-shadow:${BRAND.cardShadow}; padding:40px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="font-family:${FONT_HEADING}; font-size:32px; line-height:1.2; font-weight:400; letter-spacing:-0.03em; color:${BRAND.heading}; padding-bottom:${input.greeting ? 20 : 10}px;">${heading}</td>
                </tr>
                ${input.greeting ? paragraph(escapeHtml(input.greeting), 14) : ''}
                ${paragraph(intro, 28)}
                ${verificationCode ? `
                <tr>
                  <td style="padding-bottom:28px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.tint}; border:1px solid ${BRAND.panelBorder}; border-radius:10px;">
                      <tr>
                        <td align="center" style="padding:20px 24px;">
                          <div style="font-family:${FONT_BODY}; font-size:12px; font-weight:600; letter-spacing:0.08em; text-transform:uppercase; color:${BRAND.primary}; padding-bottom:10px;">Your verification code</div>
                          <div style="font-family:${FONT_HEADING}; font-size:30px; font-weight:600; letter-spacing:0.2em; color:${BRAND.heading};">${escapeHtml(verificationCode)}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>` : ''}
                <tr>
                  <td style="padding-bottom:20px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                      <tr>
                        <td align="center" style="background:${BRAND.primary}; border-radius:8px;">
                          <a href="${link}" style="display:block; padding:17px 24px; font-family:${FONT_BODY}; font-size:16px; font-weight:600; line-height:20px; color:#FFFFFF; text-decoration:none;">${actionText}</a>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>
                <tr>
                  <td style="font-family:${FONT_BODY}; font-size:14px; line-height:1.7; color:${BRAND.muted}; padding-bottom:${input.sections?.length ? 24 : 20}px;">${footerNote}</td>
                </tr>
                ${(input.sections ?? [])
                  .map(
                    (section) => `
                <tr>
                  <td style="padding-bottom:24px;">
                    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border:1px solid ${BRAND.panelBorder}; border-radius:10px;">
                      <tr>
                        <td style="padding:20px 24px;">
                          ${section.heading ? `<div style="font-family:${FONT_BODY}; font-size:16px; font-weight:600; color:${BRAND.heading}; padding-bottom:8px;">${escapeHtml(section.heading)}</div>` : ''}
                          <div style="font-family:${FONT_BODY}; font-size:14px; line-height:1.7; color:${BRAND.muted};">${escapeHtml(section.body)}</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                </tr>`,
                  )
                  .join('')}
                <tr>
                  <td style="border-top:1px solid ${BRAND.divider}; padding-top:24px; font-family:${FONT_BODY}; font-size:13px; line-height:1.7; color:${BRAND.muted};">
                    If the button above doesn&#39;t work, copy and paste this link into your browser:<br />
                    <span style="color:${BRAND.primary}; word-break:break-all;">${link}</span>
                  </td>
                </tr>
                ${input.signOff?.length ? `
                <tr>
                  <td style="padding-top:24px; font-family:${FONT_BODY}; font-size:15px; line-height:1.7; color:${BRAND.body};">${input.signOff.map((line) => escapeHtml(line)).join('<br />')}</td>
                </tr>` : ''}
              </table>
            </td>
          </tr>
          ${input.legalNote ? `
          <tr>
            <td style="padding:28px 8px 0; font-family:${FONT_BODY}; font-size:12px; line-height:1.7; color:${BRAND.muted};">${escapeHtml(input.legalNote)}</td>
          </tr>` : ''}
          <tr>
            <td style="padding:${input.legalNote ? 14 : 28}px 8px 0; font-family:${FONT_BODY}; font-size:12px; line-height:1.7; color:${BRAND.muted};">
              ${WELLUNA_LEGAL_NAME} &middot; <a href="https://${WELLUNA_SITE}" style="color:${BRAND.muted}; text-decoration:underline;">${WELLUNA_SITE}</a> &middot; Questions? Contact <a href="mailto:${WELLUNA_SUPPORT_EMAIL}" style="color:${BRAND.muted}; text-decoration:underline;">${WELLUNA_SUPPORT_EMAIL}</a>
              ${input.unsubscribeGroupId ? `<br /><a href="${SENDGRID_UNSUBSCRIBE_URL_TAG}" style="color:${BRAND.muted}; text-decoration:underline;">Unsubscribe from these alerts</a>` : ''}
              <br />&copy; ${year} ${brandName}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
  }

  private buildTextEmail(input: AuthEmailInput) {
    return [
      input.heading,
      '',
      input.greeting ?? null,
      input.greeting ? '' : null,
      input.intro,
      input.verificationCode ? `Verification code: ${input.verificationCode}` : null,
      `Action: ${input.link}`,
      '',
      input.footerNote,
      ...(input.sections ?? []).flatMap((section) =>
        ['', section.heading, section.body].filter((line): line is string => line !== undefined),
      ),
      '',
      `If the button above doesn't work, copy and paste this link into your browser: ${input.link}`,
      ...(input.signOff?.length ? ['', ...input.signOff] : []),
      '',
      input.legalNote ?? null,
      `${WELLUNA_LEGAL_NAME} - ${WELLUNA_SITE} - Questions? Contact ${WELLUNA_SUPPORT_EMAIL}`,
      input.unsubscribeGroupId ? `Unsubscribe from these alerts: ${SENDGRID_UNSUBSCRIBE_URL_TAG}` : null,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');
  }

  private async sendWithSendgrid(input: AuthEmailInput, from: string) {
    const sender = this.parseSender(from);
    if (!sender) {
      throw new Error('SENDGRID_FROM_EMAIL must be a verified sender email address, for example "Welluna <noreply@example.com>".');
    }

    const response = await fetch(SENDGRID_MAIL_SEND_URL, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.env.sendgridApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        personalizations: [
          {
            to: [{ email: input.to, ...(input.name ? { name: input.name } : {}) }],
            subject: input.subject,
          },
        ],
        from: sender,
        content: [
          {
            type: 'text/plain',
            value: this.buildTextEmail(input),
          },
          {
            type: 'text/html',
            value: this.buildHtmlEmail(input),
          },
        ],
        // Suppression is entirely SendGrid's: it renders the opt-out link, hosts the preference
        // page and drops later sends to anyone in the group, so no state is kept here.
        ...(input.unsubscribeGroupId
          ? {
              asm: {
                group_id: input.unsubscribeGroupId,
                groups_to_display: [input.unsubscribeGroupId],
              },
            }
          : {}),
        tracking_settings: {
          click_tracking: {
            enable: false,
            enable_text: false,
          },
        },
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text().catch(() => '');
      throw new Error(`SendGrid mail send failed with status ${response.status}${errorBody ? `: ${errorBody.slice(0, 500)}` : ''}`);
    }
  }

  private async deliver(input: AuthEmailInput) {
    const from = this.getFromAddress();

    if (this.env.mailDisabled || !from || !this.hasRealSendgridKey()) {
      this.logger.warn(`[MAIL PREVIEW] To: ${input.to} Subject: ${input.subject} Link: ${input.link}`);
      return;
    }

    await this.sendWithSendgrid(input, from);
  }

  async sendVerificationEmail(to: string, name: string | null, verificationCode: string, link: string) {
    await this.deliver({
      to,
      name,
      link,
      verificationCode,
      subject: `${this.env.appName} - Verify your email`,
      heading: 'Verify your email address',
      intro: `Hi${name ? ` ${name}` : ''}, enter the code below to activate your account.`,
      actionText: 'Open verification page',
      footerNote: 'This verification code is for account security and will expire automatically.',
    });
  }

  async sendLoginVerificationEmail(to: string, name: string | null, verificationCode: string, link: string) {
    await this.deliver({
      to,
      name,
      link,
      verificationCode,
      subject: `${WELLUNA_BRAND_NAME} - Login verification code`,
      heading: 'Confirm this sign-in',
      intro: `Hi${name ? ` ${name}` : ''}, enter the code below to finish signing in to your account.`,
      actionText: 'Open sign-in verification',
      footerNote: 'This code is required for this login attempt and will expire automatically.',
    });
  }

  async sendPasswordResetEmail(to: string, name: string | null, link: string) {
    await this.deliver({
      to,
      name,
      link,
      subject: `${this.env.appName} - Reset your password`,
      heading: 'Reset your password',
      intro: `Hi${name ? ` ${name}` : ''}, we received a request to reset your password.`,
      actionText: 'Reset password',
      footerNote: 'If you did not request this reset, you can safely ignore this email.',
    });
  }

  async sendPasswordChangedEmail(to: string, name: string | null) {
    const link = `${this.env.frontendUrl}/dashboard`;
    await this.deliver({
      to,
      name,
      link,
      subject: `${this.env.appName} - Password changed`,
      heading: 'Your password was changed',
      intro: `Hi${name ? ` ${name}` : ''}, your account password has been successfully updated.`,
      actionText: 'Open app',
      footerNote: 'If this change was not made by you, contact support immediately.',
    });
  }

  async sendCareCircleInviteEmail(input: CareCircleInviteInput) {
    const roleDescriptions: Record<string, string> = {
      admin: 'Full access, including care coordination and inviting others.',
      editor: 'Can update care details and shared care information.',
      caregiver: 'Can log daily care details, notes, and updates.',
      viewer: 'Can view shared care information without editing it.',
    };

    const normalizedRole = input.role.trim().toLowerCase();
    const roleDescription = roleDescriptions[normalizedRole] ?? 'Has shared access based on the selected role.';

    await this.deliver({
      to: input.to,
      name: input.inviteeName,
      link: input.inviteUrl,
      subject: `${input.inviterName} invited you to ${WELLUNA_BRAND_NAME}`,
      heading: 'You have been invited to a care circle',
      intro: `${input.inviterName} invited you to help care for ${input.elderName}. Your role will be ${normalizedRole || 'viewer'}.`,
      actionText: 'Review invitation',
      footerNote: `Role access: ${roleDescription} This invitation expires in 48 hours.`,
    });
  }

  async sendWaitlistConfirmationEmail(to: string, name: string | null) {
    const recipientFirstName = firstName(name);

    await this.deliver({
      to,
      name,
      link: this.env.frontendUrl,
      subject: `${WELLUNA_BRAND_NAME} - You're on the waitlist`,
      heading: "You're on the Welluna waitlist",
      preheader: "Thanks for joining - we'll email you as soon as your spot is ready.",
      greeting: recipientFirstName ? `Hi ${recipientFirstName},` : 'Hi,',
      intro:
        "Thanks for joining the Welluna waitlist. We'll email you as soon as your spot is ready - there's nothing else you need to do for now.",
      actionText: 'Visit Welluna',
      footerNote: "In the meantime, you're welcome to look around the site to see what we're building.",
      sections: [
        {
          heading: 'What happens next',
          body:
            "We're opening access in small groups so we can help each family get set up properly. You'll get an email from us the moment your spot is ready.",
        },
      ],
      signOff: ['Take care,', 'The Welluna Team'],
      legalNote: 'You received this because this address was submitted on the Welluna waitlist form.',
    });
  }

  async sendAppointmentReminderEmail(input: AppointmentReminderInput) {
    const when = input.appointmentDate.toLocaleString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    });
    const details = [
      input.doctorName ? `Doctor: ${input.doctorName}.` : null,
      input.location ? `Location: ${input.location}.` : null,
    ].filter((value): value is string => Boolean(value)).join(' ');

    await this.deliver({
      to: input.to,
      name: input.recipientName,
      link: input.appointmentUrl,
      subject: `${this.env.appName} - Appointment reminder`,
      heading: 'Appointment reminder',
      intro: `${input.appointmentTitle} for ${input.profileName} is scheduled for ${when}. ${details}`.trim(),
      actionText: 'View appointment',
      footerNote: 'This reminder was sent approximately 24 hours before the scheduled appointment.',
    });
  }

  /**
   * Tells the profile owner their LunaTag was scanned.
   *
   * Copy is supplied by the client and rendered close to verbatim, including the word "scanned".
   * That word is a deliberate simplification on their part: a QR scan and a tapped link arrive here
   * as the same HTTP request, so we cannot actually distinguish them, and this email reports both
   * as a scan. Worth remembering if a support case ever turns on how the card was reached.
   *
   * The only link is the **public** emergency page, so the owner sees exactly what the person who
   * scanned saw. There is deliberately no link to an authenticated screen, which keeps the email
   * useless to anyone who intercepts it, and the recovery step is plain text for the same reason.
   */
  /**
   * Warns a customer that a free trial is about to become a charge.
   *
   * Says the date, the plan, and what happens if they do nothing, because the complaint
   * this exists to prevent is "I was charged and nobody told me". The link goes to their
   * own settings, where the subscription can be changed or cancelled before the date.
   */
  async sendTrialEndingEmail(input: TrialEndingInput) {
    const when = input.trialEndsAt.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
    const recipientFirstName = firstName(input.recipientName);
    const planLabel = input.planName.replace(/\b\w/g, (letter) => letter.toUpperCase());

    await this.deliver({
      to: input.to,
      name: input.recipientName,
      link: input.billingUrl,
      subject: `${this.env.appName} - Your free trial ends ${when}`,
      heading: 'Your free trial is ending',
      preheader: `Your ${planLabel} trial ends on ${when}.`,
      greeting: recipientFirstName ? `Hi ${recipientFirstName},` : 'Hi,',
      intro: `Your ${planLabel} free trial ends on ${when}. If you would like to carry on, there is nothing to do — your subscription will continue and billing starts that day.`,
      actionText: 'Review your subscription',
      footerNote: 'You can change or cancel your plan at any time before that date from your settings.',
      sections: [
        {
          heading: 'If you would rather not continue',
          body: 'Cancel from your settings before the trial ends and you will not be charged. Your care records stay in your account either way.',
        },
      ],
      signOff: ['Take care,', 'The Welluna Team'],
      legalNote: 'You received this because a free trial is active on this Welluna account.',
    });
  }

  async sendLunaTagAccessEmail(input: LunaTagAccessInput) {
    const profileFirstName = firstName(input.profileName) ?? input.profileName;
    const recipientFirstName = firstName(input.recipientName);

    await this.deliver({
      to: input.to,
      name: input.recipientName,
      link: input.emergencyUrl,
      subject: `${profileFirstName}'s LunaTag was scanned`,
      heading: `${profileFirstName}'s LunaTag was scanned`,
      preheader: `Someone just viewed the emergency card for ${profileFirstName}.`,
      greeting: recipientFirstName ? `Hi ${recipientFirstName},` : 'Hi,',
      intro: `${profileFirstName}'s LunaTag was scanned on ${input.accessedAtLabel}, and the emergency card was viewed. This is the same information a first responder would see.`,
      actionText: 'View what they saw',
      footerNote:
        'This link reflects your current sharing settings, which may differ slightly from what was visible at the time of the scan.',
      sections: [
        {
          heading: "Didn't expect this?",
          body:
            "If you don't recognize this activity, open Welluna and go to LunaTag to generate a new code. The current link will stop working immediately once you do.",
        },
      ],
      signOff: ['Take care,', 'The Welluna Team'],
      legalNote: `You're receiving this because you're listed as the primary contact for ${profileFirstName}'s profile, and a LunaTag linked to that profile was scanned.`,
      // The one email in this service a recipient may switch off. Handled wholly by SendGrid, so
      // opting out is invisible to the app: the app still calls this method and SendGrid drops it.
      unsubscribeGroupId: this.env.sendgridLunaTagUnsubscribeGroupId || undefined,
    });
  }
}
