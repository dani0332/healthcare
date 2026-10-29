import { EmailTemplateService } from './email-template.service';
import { EmailService } from './email.service';

const originalEnv = process.env;

describe('EmailService', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    process.env = {
      ...originalEnv,
      FRONTEND_URL: 'https://www.getwelluna.com',
      SENDGRID_API_KEY: 'SG.test-key',
      MAIL_DISABLED: 'false',
    };
    // Tests that expect no unsubscribe group must not depend on the ambient shell or a local .env.
    delete process.env.SENDGRID_LUNATAG_UNSUBSCRIBE_GROUP_ID;
  });

  /** The HTML and plain-text halves of whatever was last handed to SendGrid. */
  async function renderVerificationEmail() {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());
    await service.sendVerificationEmail('jason@example.com', 'Jason Jordan', '123456', 'https://www.getwelluna.com/auth/verify-email');

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));
    return { text: String(body.content[0].value), html: String(body.content[1].value) };
  }

  it('tells the recipient how long the code lasts', async () => {
    // Taken from the same constant the token expiry uses, so the promise cannot drift from
    // the behaviour.
    const { html } = await renderVerificationEmail();

    expect(html).toContain('Expires in 15 minutes.');
  });

  it('shows the logo as a hosted image with the brand name as fallback text', async () => {
    // Email clients do not render SVG and many block images until asked, so this has to be a
    // bitmap on an absolute URL with alt text worth reading.
    const { html } = await renderVerificationEmail();

    expect(html).toContain('https://www.getwelluna.com/images/logo-email.png');
    expect(html).toMatch(/<img[^>]+alt="[^"]*Welluna/);
  });

  it('closes every email with the same four footer lines', async () => {
    const { html, text } = await renderVerificationEmail();

    for (const fragment of [
      'Questions? Contact us at',
      'support@getwelluna.com',
      'Welluna, Inc.',
      'getwelluna.com',
      'automated message',
    ]) {
      expect(html).toContain(fragment);
    }

    // The plain-text alternative has to say the same thing; a reader on a text-only client
    // should not lose the contact address or the do-not-reply notice.
    expect(text).toContain('Questions? Contact us at support@getwelluna.com');
    expect(text).toContain("This is an automated message, so please don't reply to it.");
  });

  it('puts the legal name in the copyright, not whatever APP_NAME happens to be', async () => {
    // APP_NAME was set to "WellunaCare" in a deployed environment and surfaced in the
    // copyright line. The footer states the company, which does not vary by deployment.
    process.env.APP_NAME = 'Something Else';

    const { html } = await renderVerificationEmail();

    expect(html).toContain('&copy; ' + new Date().getFullYear() + ' Welluna, Inc.');
  });

  it('sends password changed email with direct dashboard link and click tracking disabled', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendPasswordChangedEmail('jason@example.com', 'Jason Jordan');

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.personalizations[0].to[0]).toEqual({
      email: 'jason@example.com',
      name: 'Jason Jordan',
    });
    expect(body.content[0].value).toContain('Action: https://www.getwelluna.com/dashboard');
    expect(body.content[1].value).toContain('href="https://www.getwelluna.com/dashboard"');
    expect(body.tracking_settings.click_tracking).toEqual({
      enable: false,
      enable_text: false,
    });
  });

  it('sends care circle invitation with the Welluna invitation subject', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendCareCircleInviteEmail({
      to: 'care@example.com',
      inviteeName: 'Care User',
      inviterName: 'Jamshed',
      elderName: 'Alice Ewing',
      role: 'viewer',
      inviteUrl: 'https://www.getwelluna.com/accept-invite?token=test-token',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.personalizations[0].subject).toBe('Jamshed invited you to Welluna');
    expect(body.personalizations[0].subject).not.toBe('Enter Welluna User');
    expect(body.content[0].value).toContain('Action: https://www.getwelluna.com/accept-invite?token=test-token');
  });

  it('offers SendGrid-hosted unsubscribe on the LunaTag alert when a group is configured', async () => {
    process.env.SENDGRID_LUNATAG_UNSUBSCRIBE_GROUP_ID = '4321';

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendLunaTagAccessEmail({
      to: 'owner@example.com',
      recipientName: 'Sara',
      profileName: 'Margaret',
      accessedAtLabel: '21 Sep 2026 at 3:14 PM',
      deviceLabel: 'an iPhone',
      emergencyUrl: 'https://www.getwelluna.com/emergency/token123',
    });

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.asm).toEqual({ group_id: 4321, groups_to_display: [4321] });
    // SendGrid swaps this tag for the hosted opt-out URL, so no route of ours is involved.
    expect(body.content[0].value).toContain('<%asm_group_unsubscribe_raw_url%>');
    expect(body.content[1].value).toContain('href="<%asm_group_unsubscribe_raw_url%>"');
  });

  it('omits the unsubscribe group when none is configured', async () => {
    delete process.env.SENDGRID_LUNATAG_UNSUBSCRIBE_GROUP_ID;

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendLunaTagAccessEmail({
      to: 'owner@example.com',
      recipientName: 'Sara',
      profileName: 'Margaret',
      accessedAtLabel: '21 Sep 2026 at 3:14 PM',
      deviceLabel: 'an iPhone',
      emergencyUrl: 'https://www.getwelluna.com/emergency/token123',
    });

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.asm).toBeUndefined();
    expect(body.content[1].value).not.toContain('asm_group_unsubscribe_raw_url');
  });

  it('never makes account emails unsubscribable, so a reset can not be suppressed', async () => {
    process.env.SENDGRID_LUNATAG_UNSUBSCRIBE_GROUP_ID = '4321';

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendPasswordResetEmail('jason@example.com', 'Jason', 'https://www.getwelluna.com/reset?token=t');

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.asm).toBeUndefined();
  });

  it('escapes names from user input in the HTML body', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendLunaTagAccessEmail({
      to: 'owner@example.com',
      recipientName: 'Sara',
      profileName: '<script>alert(1)</script>',
      accessedAtLabel: '21 Sep 2026 at 3:14 PM',
      deviceLabel: 'an iPhone',
      emergencyUrl: 'https://www.getwelluna.com/emergency/token123',
    });

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.content[1].value).not.toContain('<script>');
    expect(body.content[1].value).toContain('&lt;script&gt;');
  });
  it('renders the client-approved LunaTag scan copy, addressing people by first name', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendLunaTagAccessEmail({
      to: 'sara@example.com',
      recipientName: 'Sara Whitfield',
      profileName: 'Margaret Whitfield',
      accessedAtLabel: 'Monday, September 21 at 4:21 PM EDT',
      deviceLabel: 'an iPhone',
      emergencyUrl: 'https://www.getwelluna.com/emergency/abc123token',
    });

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));
    const text = body.content[0].value as string;
    const html = body.content[1].value as string;

    // First names only, and no "Welluna - " subject prefix, per the approved copy.
    expect(body.personalizations[0].subject).toBe("Margaret's LunaTag was scanned");
    expect(text).toContain('Hi Sara,');
    expect(text).not.toContain('Whitfield');

    expect(text).toContain(
      "Margaret's LunaTag was scanned on Monday, September 21 at 4:21 PM EDT, and the emergency card was viewed. This is the same information a first responder would see.",
    );
    expect(html).toContain('View what they saw');
    expect(text).toContain(
      'This link reflects your current sharing settings, which may differ slightly from what was visible at the time of the scan.',
    );
    expect(text).toContain("Didn't expect this?");
    expect(text).toContain('Take care,');
    expect(text).toContain('The Welluna Team');
    expect(text).toContain("You're receiving this because you're listed as the primary contact for Margaret's profile");
    expect(text).toContain('Welluna, Inc.');
    expect(text).toContain('support@getwelluna.com');

    // The preheader is a hidden div, so it must not repeat as visible copy.
    expect(html).toContain('Someone just viewed the emergency card for Margaret.');
  });

  it('greets without a name when the owner has no name on file', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendLunaTagAccessEmail({
      to: 'sara@example.com',
      recipientName: null,
      profileName: 'Margaret',
      accessedAtLabel: 'Monday, September 21 at 4:21 PM EDT',
      deviceLabel: 'an iPhone',
      emergencyUrl: 'https://www.getwelluna.com/emergency/abc123token',
    });

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));

    expect(body.content[0].value).toContain('Hi,');
  });
  it('styles emails with the onboarding palette, not the legacy warm-cream one', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendPasswordChangedEmail('jason@example.com', 'Jason Jordan');

    const [, requestInit] = fetchMock.mock.calls[0];
    const html = JSON.parse(String(requestInit?.body)).content[1].value as string;

    // Tokens taken from onboarding-card.tsx and concern-step.tsx.
    expect(html).toContain('#108135');
    expect(html).toContain('#FBFBFA');
    expect(html).toContain('#F0F1EF');
    expect(html).toContain('border-radius:27px');

    // The older screens' palette. These regressed once already, so they are pinned shut.
    for (const legacy of ['#3B6B4E', '#FBF8F4', '#F2A97E', '#EBF4EE', '#8A9A8D']) {
      expect(html).not.toContain(legacy);
    }
  });

  it('sends the waitlist confirmation with a first-name greeting and sign-off', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService(templateStub());

    await service.sendWaitlistConfirmationEmail('ava@example.com', 'Ava Chen');

    const [, requestInit] = fetchMock.mock.calls[0];
    const body = JSON.parse(String(requestInit?.body));
    const text = body.content[0].value as string;

    expect(text).toContain('Hi Ava,');
    // The greeting used to be glued to the intro, surname included.
    expect(text).not.toContain('Hi Ava Chen,');
    expect(text).toContain('What happens next');
    expect(text).toContain('The Welluna Team');
    expect(text).toContain('You received this because this address was submitted on the Welluna waitlist form.');

    // A waitlist confirmation is transactional, so it carries no unsubscribe group today.
    expect(body.asm).toBeUndefined();
  });
});

/**
 * The real template service backed by an empty table, so these tests exercise the actual
 * registry defaults and the actual placeholder substitution.
 *
 * An earlier version of this stub reimplemented substitution and covered only some fields,
 * which quietly left `{{name}}` in the greeting — the kind of divergence a hand-written
 * fake invites.
 */
function templateStub(): EmailTemplateService {
  return new EmailTemplateService({ find: async () => [] } as never);
}
