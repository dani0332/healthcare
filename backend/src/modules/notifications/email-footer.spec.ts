import { EmailService } from './email.service';

/**
 * The block at the foot of every Welluna email.
 *
 * It sat left-aligned under a centred card, which is what "the layout is off and the footer
 * information is not centered" was describing. Centring it needs both the `align` attribute
 * and the CSS property: Outlook on Windows renders these tables through Word, which honours
 * the attribute and ignores `text-align` on a table cell, so the CSS alone would have fixed
 * it everywhere except the client most likely to show it wrong.
 */
describe('email footer', () => {
  const originalEnv = process.env;
  let service: EmailService;

  beforeEach(() => {
    // The constructor reads the environment for the links it builds.
    process.env = { ...originalEnv, FRONTEND_URL: 'https://www.getwelluna.com', MAIL_DISABLED: 'true' };
    service = new EmailService({} as never);
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  // `buildHtmlEmail` is private; these are about the markup it produces, which is the thing
  // that was wrong, so it is reached deliberately rather than through a live send.
  const render = (overrides: Record<string, unknown> = {}) =>
    (service as unknown as { buildHtmlEmail: (input: unknown) => string }).buildHtmlEmail({
      heading: 'Care circle invitation',
      intro: 'You have been invited to a care circle.',
      actionText: 'Accept invitation',
      link: 'https://www.getwelluna.com/accept-invite?token=abc',
      footerNote: 'You received this because somebody invited you to a care circle.',
      signOff: ['Take care,', 'The Welluna Team'],
      ...overrides,
    });

  function footerCell(html: string) {
    // The cell carrying the support address is the footer block.
    const cells = html.split('<tr>').filter((chunk) => chunk.includes('Questions? Contact us at'));
    return cells[0] ?? '';
  }

  it('centres the footer with the attribute Outlook honours', () => {
    const cell = footerCell(render());

    expect(cell).toContain('align="center"');
  });

  it('centres it with CSS too, for every other client', () => {
    const cell = footerCell(render());

    expect(cell).toContain('text-align:center');
  });

  it('centres the legal note that sits above it', () => {
    const html = render({ legalNote: 'Welluna is not a covered entity under HIPAA.' });
    const note = html.split('<tr>').find((chunk) => chunk.includes('covered entity')) ?? '';

    expect(note).toContain('align="center"');
    expect(note).toContain('text-align:center');
  });

  it('still carries what the footer is for', () => {
    const cell = footerCell(render());

    expect(cell).toContain('Questions? Contact us at');
    expect(cell).toContain('This is an automated message');
  });
});
