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
    const escapedHeading = input.heading;
    const escapedIntro = input.intro;
    const escapedActionText = input.actionText;
    const escapedFooterNote = input.footerNote;
    const verificationCode = input.verificationCode?.trim();

    return `
      <div style="font-family: Arial, sans-serif; background:#f8fafc; padding:24px; color:#0f172a;">
        <div style="max-width:640px; margin:0 auto; background:#ffffff; border-radius:16px; padding:32px; border:1px solid #e2e8f0;">
          <h1 style="margin:0 0 16px; font-size:24px;">${escapedHeading}</h1>
          <p style="font-size:16px; line-height:1.6; margin:0 0 24px;">${escapedIntro}</p>
          ${verificationCode ? `
            <div style="margin:0 0 24px; padding:18px 20px; border-radius:12px; border:1px solid #cbd5e1; background:#f8fafc;">
              <p style="margin:0 0 8px; font-size:13px; font-weight:700; letter-spacing:0.08em; text-transform:uppercase; color:#334155;">Your verification code</p>
              <div style="font-size:28px; font-weight:700; letter-spacing:0.24em; color:#0f172a;">${verificationCode}</div>
            </div>
          ` : ''}
          <p style="margin:0 0 28px;">
            <a href="${input.link}" style="display:inline-block; background:#0f766e; color:#ffffff; text-decoration:none; padding:14px 24px; border-radius:10px; font-weight:600;">
              ${escapedActionText}
            </a>
          </p>
          <p style="font-size:14px; line-height:1.6; color:#475569; margin:0 0 12px;">${escapedFooterNote}</p>
          <p style="font-size:12px; color:#64748b; margin:0;">If the button does not work, paste this URL into your browser:</p>
          <p style="font-size:12px; word-break:break-all; color:#334155;">${input.link}</p>
        </div>
      </div>
    `;
  }

  private buildTextEmail(input: AuthEmailInput) {
    return [
      input.heading,
      '',
      input.intro,
      input.verificationCode ? `Verification code: ${input.verificationCode}` : null,
      `Action: ${input.link}`,
      '',
      input.footerNote,
    ]
      .filter((line): line is string => Boolean(line))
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
    await this.deliver({
      to,
      name,
      link: this.env.frontendUrl,
      subject: `${WELLUNA_BRAND_NAME} - You're on the waitlist`,
      heading: "You're on the Welluna waitlist",
      intro: `Hi${name ? ` ${name}` : ''}, thanks for joining the Welluna waitlist. We'll email you as soon as your spot is ready.`,
      actionText: 'Visit Welluna',
      footerNote: 'You received this because this address was submitted on the Welluna waitlist form. No further action is needed.',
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
   * Tells the profile owner their public LunaTag link was opened.
   *
   * Two deliberate constraints. The only link in the email is the **public** emergency page, so
   * the owner can see exactly what the person who opened it saw; there is no link to an
   * authenticated screen, which keeps the email useless to a phisher who intercepts it. And the
   * recovery instruction is plain text rather than a link, for the same reason.
   *
   * The wording says "opened", never "scanned" — a QR scan and a tapped link are the same HTTP
   * request to us, and claiming to know which would be a lie to someone reading an alarming
   * email about their parent.
   */
  async sendLunaTagAccessEmail(input: LunaTagAccessInput) {
    await this.deliver({
      to: input.to,
      name: input.recipientName,
      link: input.emergencyUrl,
      subject: `${this.env.appName} - ${input.profileName}'s LunaTag was opened`,
      heading: `${input.profileName}'s LunaTag was opened`,
      // , using ${input.deviceLabel}.
      intro: `Someone opened the emergency card for ${input.profileName} on ${input.accessedAtLabel}. This is the same page a first responder sees.`,
      actionText: 'See what they saw',
      footerNote:
        'The page above reflects your current sharing settings, which may differ from what was visible at the time it was opened. If you do not recognise this, open Welluna and go to LunaTag to generate a new code — the old link will stop working.',
    });
  }
}
