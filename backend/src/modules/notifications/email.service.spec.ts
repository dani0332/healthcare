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
  });

  it('sends password changed email with direct dashboard link and click tracking disabled', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      status: 202,
      text: async () => '',
    } as Response);

    const service = new EmailService();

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

    const service = new EmailService();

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
});
