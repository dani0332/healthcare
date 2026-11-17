import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  collectPlaceholders,
  EMAIL_TEMPLATE_DEFINITIONS,
  EmailTemplateContent,
  getEmailTemplateDefinition,
} from './email-templates.registry';
import { EmailTemplateEntity } from './entities/email-template.entity';

const CACHE_TTL_MS = 30_000;

type TemplateValues = Record<string, string | null | undefined>;

/**
 * Resolves an email's copy: the admin's edit if there is one, the shipped default if not.
 *
 * ## Why it is cached, and only briefly
 *
 * Every send would otherwise be a database read, including the ones in a reminder sweep.
 * Thirty seconds is long enough to make a batch cheap and short enough that an admin who
 * saves a change and immediately sends a test sees the new wording.
 *
 * ## Why a missing row is normal
 *
 * Templates are only stored once edited. An empty table means every email uses the copy in
 * the registry, which is also what happens for a template added in code after the fact.
 */
@Injectable()
export class EmailTemplateService {
  private readonly logger = new Logger(EmailTemplateService.name);
  private cache = new Map<string, EmailTemplateContent>();
  private cacheLoadedAt = 0;

  constructor(
    @InjectRepository(EmailTemplateEntity)
    private readonly templateRepository: Repository<EmailTemplateEntity>,
  ) {}

  /**
   * The copy for one template with its placeholders filled in.
   *
   * Falls back to the registry defaults if the database cannot be reached: an email with
   * slightly stale wording is better than a verification code nobody receives.
   */
  async render(key: string, values: TemplateValues): Promise<EmailTemplateContent> {
    const definition = getEmailTemplateDefinition(key);
    if (!definition) {
      throw new Error(`Unknown email template "${key}".`);
    }

    let content = definition.defaults;
    try {
      await this.ensureFresh();
      content = this.cache.get(key) ?? definition.defaults;
    } catch (error) {
      this.logger.error(
        `Could not load email templates, using defaults: ${error instanceof Error ? error.message : 'unknown error'}`,
      );
    }

    return substitute(content, values);
  }

  /** Every template, with whether it has been edited. For the admin console. */
  async listForAdmin() {
    const rows = await this.templateRepository.find();
    const rowsByKey = new Map(rows.map((row) => [row.key, row]));

    return {
      templates: EMAIL_TEMPLATE_DEFINITIONS.map((definition) => {
        const row = rowsByKey.get(definition.key);
        return {
          key: definition.key,
          label: definition.label,
          group: definition.group,
          description: definition.description,
          trigger: definition.trigger,
          placeholders: definition.placeholders,
          isCustomised: Boolean(row),
          updatedAt: row?.updatedAt?.toISOString() ?? null,
          updatedByEmail: row?.updatedByEmail ?? null,
          defaults: definition.defaults,
          content: row?.content ?? definition.defaults,
        };
      }),
    };
  }

  async getForAdmin(key: string) {
    const { templates } = await this.listForAdmin();
    const template = templates.find((candidate) => candidate.key === key);
    if (!template) throw new NotFoundException('That email template does not exist.');
    return template;
  }

  /**
   * Saves an edit, after checking it still contains everything the sending code relies on.
   */
  async update(key: string, content: EmailTemplateContent, editor: { adminId: string; email: string }) {
    const definition = getEmailTemplateDefinition(key);
    if (!definition) throw new NotFoundException('That email template does not exist.');

    this.assertRequiredPlaceholders(definition.key, content);

    await this.templateRepository.save(
      this.templateRepository.create({
        key,
        content,
        updatedByAdminId: editor.adminId,
        updatedByEmail: editor.email,
      }),
    );

    this.invalidate();
    return this.getForAdmin(key);
  }

  /** Drops the override, which returns the template to the wording that ships in code. */
  async resetToDefault(key: string) {
    const definition = getEmailTemplateDefinition(key);
    if (!definition) throw new NotFoundException('That email template does not exist.');

    await this.templateRepository.delete({ key });
    this.invalidate();
    return this.getForAdmin(key);
  }

  /**
   * Renders a template against sample values, without saving or sending.
   *
   * The sample is derived from the declared placeholders rather than hardcoded, so a
   * template that gains one gets a preview for it automatically.
   */
  async preview(key: string, content?: EmailTemplateContent) {
    const definition = getEmailTemplateDefinition(key);
    if (!definition) throw new NotFoundException('That email template does not exist.');

    const candidate = content ?? (await this.getForAdmin(key)).content;
    this.assertRequiredPlaceholders(definition.key, candidate);

    const sample: TemplateValues = Object.fromEntries(
      definition.placeholders.map((placeholder) => [placeholder.token, sampleValue(placeholder.token)]),
    );

    return { key, rendered: substitute(candidate, sample), sample };
  }

  private assertRequiredPlaceholders(key: string, content: EmailTemplateContent) {
    const definition = getEmailTemplateDefinition(key);
    if (!definition) return;

    const present = collectPlaceholders(content);
    const missing = definition.placeholders
      .filter((placeholder) => placeholder.required && !present.has(placeholder.token))
      .map((placeholder) => `{{${placeholder.token}}}`);

    if (missing.length) {
      // Refused rather than silently repaired: a verification email without its code is an
      // account nobody can activate, and the admin needs to know where to put it back.
      throw new BadRequestException(
        `This email cannot be saved without ${missing.join(' and ')}. Put it back somewhere in the message.`,
      );
    }
  }

  private invalidate() {
    this.cache.clear();
    this.cacheLoadedAt = 0;
  }

  private async ensureFresh() {
    if (Date.now() - this.cacheLoadedAt < CACHE_TTL_MS) return;

    const rows = await this.templateRepository.find();
    this.cache = new Map(rows.map((row) => [row.key, row.content]));
    this.cacheLoadedAt = Date.now();
  }
}

/** Replaces `{{token}}` everywhere in a template's copy. */
function substitute(content: EmailTemplateContent, values: TemplateValues): EmailTemplateContent {
  const apply = (value: string) =>
    value.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (match, token: string) => {
      const replacement = values[token];
      // An unknown token is left as written rather than blanked, so a typo in the console
      // shows up in the preview instead of quietly deleting a sentence.
      return replacement === undefined ? match : (replacement ?? '');
    });

  const applyOptional = (value?: string) => (value === undefined ? undefined : apply(value));

  return {
    subject: apply(content.subject),
    heading: apply(content.heading),
    intro: apply(content.intro),
    actionText: apply(content.actionText),
    footerNote: apply(content.footerNote),
    preheader: applyOptional(content.preheader),
    greeting: applyOptional(content.greeting),
    legalNote: applyOptional(content.legalNote),
    sections: content.sections?.map((section) => ({
      heading: applyOptional(section.heading),
      body: apply(section.body),
    })),
    signOff: content.signOff?.map(apply),
  };
}

function sampleValue(token: string) {
  const samples: Record<string, string> = {
    name: 'Sam',
    code: '123456',
    inviterName: 'Dana Reed',
    profileName: 'Margaret Reed',
    roleLabel: 'Editor',
    appointmentTitle: 'Cardiology follow-up',
    when: 'Monday, 2 March 2026 at 3:00 PM',
    details: 'Doctor: Dr Chen. Location: City Hospital.',
    planName: 'Duo',
  };

  return samples[token] ?? `{{${token}}}`;
}
