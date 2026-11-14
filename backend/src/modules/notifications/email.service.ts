import { Injectable, Logger } from '@nestjs/common';
import { EmailTemplateService } from './email-template.service';
import { EMAIL_CODE_TTL_MINUTES } from '../auth/auth.constants';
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
   * Where a reply should go, when that is not the sending address.
   *
   * A support request is sent from Welluna's own verified sender — SendGrid will not accept
   * an arbitrary person's address as `from` — so without this, hitting reply in the support
   * inbox answers Welluna rather than the person who wrote in.
   */
  replyTo?: { email: string; name?: string };
  /**
   * SendGrid Unsubscribe Group id. Set only on emails the recipient may opt out of, which is why it
   * is per-send rather than global: suppressing a password reset or a verification code would lock
   * someone out of their account. When set, the footer offers SendGrid's hosted opt-out link.
   */
  unsubscribeGroupId?: number;
};

type SupportRequestInput = {
  name: string;
  email: string;
  topic?: string;
  message: string;
  /** Present when the message came from inside the app rather than the marketing site. */
  accountId?: string | null;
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

/**
 * Somebody whose Care Circle access has been paused because the account moved to a smaller
 * plan.
 *
 * They did nothing and they were not removed. Without this note the only thing they can
 * observe is a care profile that has vanished from their account, and the only available
 * reading of that is that the family cut them out.
 */
type CircleMemberPausedInput = {
  to: string;
  memberName: string | null;
  /** Whose account it is, so the recipient knows who to ask. */
  accountHolder: string;
  planName: string;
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
/** Where the Contact Support form delivers. Overridable so staging can be pointed elsewhere. */
const SUPPORT_INBOX = process.env.SUPPORT_INBOX_EMAIL?.trim() || `support@${WELLUNA_SITE}`;
const WELLUNA_SUPPORT_EMAIL = 'support@getwelluna.com';

/**
 * The logo, as a hosted image rather than inline.
 *
 * Absolute and on the marketing site, not the app: an email is read long after it was sent,
 * often by someone who is not signed in, and most clients refuse to load an image that needs
 * a session. Served at twice its display size so it stays sharp on a phone, and every client
 * that blocks images by default falls back to the alt text, which is why that carries the
 * brand name.
 */
/**
 * Where the logo lives, relative to whichever app host is sending.
 *
 * This was hardcoded to `https://www.getwelluna.com/images/logo-email.png`, which returns
 * 404: the image is served by the Next.js app, and `www` is the marketing site — a different
 * host entirely. Every email therefore carried a broken image, which is exactly what was
 * reported, and a template preview could not show it because the preview renders the same
 * dead URL.
 *
 * Derived from `FRONTEND_URL` instead, so each environment points at its own copy and the
 * image is always served by a host that actually has it.
 */
const WELLUNA_LOGO_PATH = '/images/logo-email.png';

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

  constructor(private readonly templates: EmailTemplateService) {}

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

  /** The absolute logo URL for this environment. Trailing slashes are trimmed so the path does not double up. */
  private logoUrl() {
    const base = (this.env.frontendUrl ?? '').replace(/\/+$/, '');
    return `${base}${WELLUNA_LOGO_PATH}`;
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
            <td style="padding:0 2px 40px;">
              <img src="${this.logoUrl()}" width="220" height="60" alt="${brandName}" style="display:block; width:220px; max-width:220px; height:auto; border:0; outline:none; text-decoration:none;" />
            </td>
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
                          <div style="font-family:${FONT_BODY}; font-size:13px; line-height:1.6; color:${BRAND.muted}; padding-top:10px;">Expires in ${EMAIL_CODE_TTL_MINUTES} minutes.</div>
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
            <td align="center" style="padding:28px 8px 0; font-family:${FONT_BODY}; font-size:12px; line-height:1.7; color:${BRAND.muted}; text-align:center;">${escapeHtml(input.legalNote)}</td>
          </tr>` : ''}
          <!--
            Centred, and with the align attribute as well as the CSS property: Outlook on
            Windows renders these tables through Word, which ignores text-align on a table
            cell. The footer sat hard against the left edge under a centred card.
          -->
          <tr>
            <td align="center" style="padding:${input.legalNote ? 14 : 28}px 8px 0; font-family:${FONT_BODY}; font-size:12px; line-height:1.7; color:${BRAND.muted}; text-align:center;">
              Questions? Contact us at <a href="mailto:${WELLUNA_SUPPORT_EMAIL}" style="color:${BRAND.muted}; text-decoration:underline;">${WELLUNA_SUPPORT_EMAIL}</a>
              <br />${WELLUNA_LEGAL_NAME} &middot; <a href="https://${WELLUNA_SITE}" style="color:${BRAND.muted}; text-decoration:underline;">${WELLUNA_SITE}</a>
              <br />This is an automated message, so please don&rsquo;t reply to it.
              ${input.unsubscribeGroupId ? `<br /><a href="${SENDGRID_UNSUBSCRIBE_URL_TAG}" style="color:${BRAND.muted}; text-decoration:underline;">Unsubscribe from these alerts</a>` : ''}
              <br />&copy; ${year} ${WELLUNA_LEGAL_NAME}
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
      `Questions? Contact us at ${WELLUNA_SUPPORT_EMAIL}`,
      `${WELLUNA_LEGAL_NAME} - ${WELLUNA_SITE}`,
      `This is an automated message, so please don't reply to it.`,
      `(c) ${new Date().getFullYear()} ${WELLUNA_LEGAL_NAME}`,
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
        ...(input.replyTo ? { reply_to: input.replyTo } : {}),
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
    const template = await this.templates.render('email_verification', { name: firstName(name) ?? "", code: verificationCode });

    await this.deliver({
      to,
      name,
      link,
      verificationCode,
      ...template,
    });
  }

  async sendLoginVerificationEmail(to: string, name: string | null, verificationCode: string, link: string) {
    const template = await this.templates.render('login_verification', { name: firstName(name) ?? "", code: verificationCode });

    await this.deliver({
      to,
      name,
      link,
      verificationCode,
      ...template,
    });
  }

  async sendPasswordResetEmail(to: string, name: string | null, link: string) {
    const template = await this.templates.render('password_reset', { name: firstName(name) ?? "" });

    await this.deliver({
      to,
      name,
      link,
      ...template,
    });
  }

  async sendPasswordChangedEmail(to: string, name: string | null) {
    const template = await this.templates.render('password_changed', { name: firstName(name) ?? "" });

    await this.deliver({
      to,
      name,
      link: `${this.env.frontendUrl}/dashboard`,
      ...template,
    });
  }

  /**
   * The code that confirms a new login address, sent to that new address.
   *
   * Deliberately not routed through the stored templates: this one is only ever sent to an
   * address the account has not yet proven it controls, and an operator editing the template
   * must not be able to turn it into something that reads like a routine notice.
   */
  async sendEmailChangeVerificationEmail(to: string, name: string | null, code: string, previousEmail: string) {
    await this.deliver({
      to,
      name,
      link: `${this.env.frontendUrl}/settings`,
      subject: `${code} is your Welluna email change code`,
      heading: 'Confirm your new email address',
      preheader: `Use ${code} to finish changing the email on your Welluna account.`,
      greeting: firstName(name) ? `Hi ${firstName(name)},` : 'Hi,',
      intro: `A request was made to change the email on the Welluna account currently using ${previousEmail} to this address. Enter this code in Welluna to confirm it.`,
      verificationCode: code,
      actionText: 'Open Welluna settings',
      sections: [
        {
          heading: "Didn't request this?",
          body: 'Ignore this email and nothing will change. The address on the account stays as it is, and this code expires on its own.',
        },
      ],
      signOff: ['Take care,', 'The Welluna Team'],
      footerNote: `Expires in ${EMAIL_CODE_TTL_MINUTES} minutes.`,
    });
  }

  /**
   * Tells the old address that the login email moved.
   *
   * Sent after the change, to the address that is losing access. Somebody who takes over an
   * unlocked session can change the address; this is the only notice the real owner gets,
   * and without it the first they would know is a failed sign-in.
   */
  async sendEmailChangedNoticeEmail(to: string, name: string | null, newEmail: string) {
    await this.deliver({
      to,
      name,
      link: `${this.env.frontendUrl}/forgot-password`,
      subject: 'The email on your Welluna account was changed',
      heading: 'Your account email was changed',
      preheader: `Welluna sign-in for this account has moved to ${newEmail}.`,
      greeting: firstName(name) ? `Hi ${firstName(name)},` : 'Hi,',
      intro: `The email used to sign in to your Welluna account was changed to ${newEmail}. Sign-in and all future notifications now go there instead of here.`,
      actionText: 'Secure your account',
      sections: [
        {
          heading: "Didn't do this?",
          body:
            'Someone else may have access to your account. Reset the password immediately using the button above, and contact support@getwelluna.com so we can help you recover it.',
        },
      ],
      signOff: ['Take care,', 'The Welluna Team'],
      footerNote: 'You are receiving this at the previous address because the change affects access to the account.',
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

    const template = await this.templates.render('care_circle_invite', {
      inviterName: input.inviterName,
      profileName: input.elderName,
      roleLabel: normalizedRole || 'viewer',
      roleDescription,
    });

    await this.deliver({
      to: input.to,
      name: input.inviteeName,
      link: input.inviteUrl,
      ...template,
    });
  }

  async sendWaitlistConfirmationEmail(to: string, name: string | null) {
    const template = await this.templates.render('waitlist_confirmation', { name: firstName(name) ?? "" });

    await this.deliver({
      to,
      name,
      link: this.env.frontendUrl,
      ...template,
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

    const template = await this.templates.render('appointment_reminder', {
      appointmentTitle: input.appointmentTitle,
      profileName: input.profileName,
      when,
      details,
    });

    await this.deliver({
      to: input.to,
      name: input.recipientName,
      link: input.appointmentUrl,
      ...template,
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
    const planLabel = input.planName.replace(/\b\w/g, (letter) => letter.toUpperCase());

    const template = await this.templates.render('trial_ending', {
      name: firstName(input.recipientName) ?? '',
      planName: planLabel,
      when,
    });

    await this.deliver({
      to: input.to,
      name: input.recipientName,
      link: input.billingUrl,
      ...template,
    });
  }

  async sendCircleMemberPaused(input: CircleMemberPausedInput) {
    const planLabel = input.planName.replace(/\b\w/g, (letter) => letter.toUpperCase());

    const template = await this.templates.render('circle_member_paused', {
      name: firstName(input.memberName) ?? '',
      accountHolder: input.accountHolder,
      planName: planLabel,
    });

    await this.deliver({
      to: input.to,
      name: input.memberName,
      // Their dashboard, not a billing page: they are not the customer and there is nothing
      // for them to pay. The other profiles they still have access to are there.
      link: `${(this.env.frontendUrl ?? '').replace(/\/+$/, '')}/dashboard`,
      ...template,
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

  /**
   * A message someone sent through the Contact Support form.
   *
   * Goes to Welluna's own support inbox, from Welluna's verified sender, with the writer's
   * address as reply-to — SendGrid will not accept an arbitrary person's address as `from`,
   * and support needs to be able to just hit reply.
   *
   * It throws when delivery fails. The form shows success only on a resolved promise, which
   * is the whole point of the change: it used to open a `mailto:` link and then claim the
   * message was on its way whether or not anything happened.
   */
  async sendSupportRequestEmail(input: SupportRequestInput) {
    const topic = input.topic?.trim() || 'General question';
    const senderName = input.name.trim();

    await this.deliver({
      to: SUPPORT_INBOX,
      name: 'Welluna Support',
      replyTo: { email: input.email, name: senderName || undefined },
      link: `https://${WELLUNA_SITE}`,
      subject: `Support request: ${topic}`,
      heading: 'New support request',
      preheader: `${senderName || input.email} wrote in about ${topic}.`,
      greeting: 'Hi,',
      intro: `${senderName || 'Someone'} (${input.email}) sent a message through the Contact Support form.`,
      // The button is noise on an internal notification, but the template requires one.
      actionText: 'Open Welluna',
      sections: [
        { heading: 'Topic', body: topic },
        { heading: 'Message', body: input.message.trim() },
        ...(input.accountId ? [{ heading: 'Account', body: `${input.email} (user ${input.accountId})` }] : []),
      ],
      signOff: [],
      footerNote: `Reply to this email to answer ${senderName || input.email} directly.`,
    });
  }
}
