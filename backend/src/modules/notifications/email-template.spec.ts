import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Test } from '@nestjs/testing';
import { EmailTemplateService } from './email-template.service';
import { getEmailTemplateDefinition } from './email-templates.registry';
import { EmailTemplateEntity } from './entities/email-template.entity';

const EDITOR = { adminId: 'admin-1', email: 'ops@welluna.com' };

/**
 * Admin-editable email copy, and the rule that makes it safe to hand over.
 *
 * Keys and placeholders belong to the code; the words belong to whoever is editing. The
 * tests that matter are the ones holding that line — an admin must be able to rewrite any
 * sentence, and must not be able to ship a verification email with no code in it.
 */
describe('EmailTemplateService', () => {
  let service: EmailTemplateService;
  let repository: { find: jest.Mock; save: jest.Mock; create: jest.Mock; delete: jest.Mock };

  beforeEach(async () => {
    repository = {
      find: jest.fn(async () => []),
      save: jest.fn(async (value) => value),
      create: jest.fn((value) => value),
      delete: jest.fn(),
    };

    const moduleRef = await Test.createTestingModule({
      providers: [EmailTemplateService, { provide: getRepositoryToken(EmailTemplateEntity), useValue: repository }],
    }).compile();

    service = moduleRef.get(EmailTemplateService);
  });

  afterEach(() => jest.clearAllMocks());

  function verificationContent(overrides: Record<string, unknown> = {}) {
    return { ...getEmailTemplateDefinition('email_verification')!.defaults, ...overrides };
  }

  describe('rendering', () => {
    it('uses the shipped wording when nothing has been edited', async () => {
      const rendered = await service.render('email_verification', { name: 'Sam', code: '123456' });

      expect(rendered.heading).toBe('Verify your email');
      expect(rendered.footerNote).toContain('123456');
    });

    it('prefers an admin edit over the default', async () => {
      repository.find.mockResolvedValue([
        { key: 'email_verification', content: verificationContent({ heading: 'Confirm your address' }) },
      ]);

      const rendered = await service.render('email_verification', { name: 'Sam', code: '123456' });

      expect(rendered.heading).toBe('Confirm your address');
    });

    it('substitutes placeholders everywhere, including the greeting', async () => {
      const rendered = await service.render('email_verification', { name: 'Sam', code: '123456' });

      // The greeting is an optional field and was the one a partial implementation missed,
      // leaving "Hi {{name}}," in a customer's inbox.
      expect(rendered.greeting).toBe('Hi Sam,');
      expect(JSON.stringify(rendered)).not.toContain('{{');
    });

    it('leaves an unknown placeholder visible rather than blanking the sentence', async () => {
      repository.find.mockResolvedValue([
        { key: 'email_verification', content: verificationContent({ intro: 'Hello {{nickname}}, here is your code.' }) },
      ]);

      const rendered = await service.render('email_verification', { name: 'Sam', code: '1' });

      // A typo in the console should be obvious in the preview, not silently delete words.
      expect(rendered.intro).toContain('{{nickname}}');
    });

    it('falls back to the shipped copy when the database cannot be read', async () => {
      repository.find.mockRejectedValue(new Error('connection refused'));

      // An email with slightly stale wording beats a verification code nobody receives.
      const rendered = await service.render('email_verification', { name: 'Sam', code: '123456' });

      expect(rendered.footerNote).toContain('123456');
    });

    it('refuses a template the application does not send', async () => {
      await expect(service.render('made_up', {})).rejects.toThrow(/Unknown email template/);
    });
  });

  describe('editing', () => {
    it('saves a rewritten template', async () => {
      await service.update('email_verification', verificationContent({ intro: 'Totally new wording. {{code}}' }), EDITOR);

      expect(repository.save).toHaveBeenCalledWith(
        expect.objectContaining({ key: 'email_verification', updatedByEmail: 'ops@welluna.com' }),
      );
    });

    it('refuses to drop a placeholder the email cannot work without', async () => {
      const withoutCode = verificationContent({
        intro: 'Enter the code to activate your account.',
        footerNote: 'Thanks for joining.',
      });

      // Without {{code}} this email is an account nobody can activate.
      await expect(service.update('email_verification', withoutCode, EDITOR)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('names the placeholder that is missing', async () => {
      const withoutCode = verificationContent({ intro: 'No code here.', footerNote: 'None here either.' });

      await expect(service.update('email_verification', withoutCode, EDITOR)).rejects.toThrow(/\{\{code\}\}/);
    });

    it('allows a required placeholder to be moved to another field', async () => {
      // Moving {{code}} from the footer into the intro is an ordinary edit; the check is
      // over the message as a whole, not field by field.
      const moved = verificationContent({
        intro: 'Your code is {{code}} — enter it to activate your account.',
        footerNote: 'This code expires shortly.',
      });

      await expect(service.update('email_verification', moved, EDITOR)).resolves.toBeDefined();
    });

    it('does not require an optional placeholder', async () => {
      const withoutName = verificationContent({ greeting: 'Hello,' });

      await expect(service.update('email_verification', withoutName, EDITOR)).resolves.toBeDefined();
    });

    it('refuses an edit to a template that does not exist', async () => {
      await expect(service.update('made_up', verificationContent(), EDITOR)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('resets by deleting the override rather than copying the default back in', async () => {
      await service.resetToDefault('email_verification');

      // A stored copy of the default would stop tracking changes made in code later.
      expect(repository.delete).toHaveBeenCalledWith({ key: 'email_verification' });
    });
  });

  describe('preview', () => {
    it('renders against sample values without saving', async () => {
      const preview = await service.preview('email_verification', verificationContent());

      expect(preview.rendered.greeting).toBe('Hi Sam,');
      expect(preview.rendered.footerNote).toContain('123456');
      expect(repository.save).not.toHaveBeenCalled();
    });

    it('refuses to preview something that could not be saved', async () => {
      const broken = verificationContent({ intro: 'no code', footerNote: 'none' });

      // Otherwise the preview looks fine and the save then fails, which reads as a bug.
      await expect(service.preview('email_verification', broken)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('the admin listing', () => {
    it('reports every template, marking which have been edited', async () => {
      repository.find.mockResolvedValue([
        { key: 'password_reset', content: verificationContent(), updatedAt: new Date(), updatedByEmail: 'ops@welluna.com' },
      ]);

      const { templates } = await service.listForAdmin();
      const reset = templates.find((template) => template.key === 'password_reset');
      const verification = templates.find((template) => template.key === 'email_verification');

      expect(reset?.isCustomised).toBe(true);
      expect(verification?.isCustomised).toBe(false);
      // The shipped copy travels with each one so the console can offer "reset to default".
      expect(verification?.defaults).toBeDefined();
    });
  });
});
