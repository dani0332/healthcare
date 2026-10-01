import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { CONTENT_BLOCK_DEFINITIONS, getContentBlockDefinition } from './content-blocks.registry';
import { ContentBlockEntity } from './entities/content-block.entity';
import { DEFAULT_LOCALE, Locale, SUPPORTED_LOCALES } from './locales';

@Injectable()
export class ContentBlocksService {
  private readonly logger = new Logger(ContentBlocksService.name);

  constructor(
    @InjectRepository(ContentBlockEntity)
    private readonly blockRepository: Repository<ContentBlockEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  private requireDefinition(slug: string) {
    const definition = getContentBlockDefinition(slug);
    if (!definition) {
      throw new BadRequestException(`Unknown content slug: ${slug}.`);
    }
    return definition;
  }

  /**
   * The public read. Returns `null` when nothing has been published, which the page treats
   * as "render the copy shipped in the component" — so an unseeded environment still shows a
   * complete site and clearing a block never produces a blank page.
   *
   * Falls back to English when the requested locale has nothing published. A half-translated
   * site is the normal state during translation work, and showing an English privacy policy
   * on a Spanish page is strictly better than showing none.
   */
  async getPublished(slug: string, locale: Locale = DEFAULT_LOCALE) {
    if (!getContentBlockDefinition(slug)) {
      return null;
    }

    const published = async (wanted: Locale) => {
      const row = await this.blockRepository.findOne({ where: { slug, locale: wanted } });
      return row && row.status === 'published' && row.body.trim() ? row : null;
    };

    const row = (await published(locale)) ?? (locale === DEFAULT_LOCALE ? null : await published(DEFAULT_LOCALE));
    if (!row) {
      return null;
    }

    return {
      slug: row.slug,
      locale: row.locale,
      // Says whether the caller got what it asked for. The pricing page uses it to decide
      // whether to show a "not yet translated" note rather than silently passing English off
      // as Spanish.
      requestedLocale: locale,
      isFallback: row.locale !== locale,
      title: row.title,
      body: row.body,
      publishedAt: row.publishedAt?.toISOString() ?? null,
    };
  }

  /**
   * Every published block for one locale, with English filling any gap. Used by pages that
   * render several blocks at once, so they cost one query rather than one per block.
   */
  async listPublished(locale: Locale = DEFAULT_LOCALE) {
    const rows = await this.blockRepository.find({ where: { status: 'published' } });

    const byLocale = new Map<string, ContentBlockEntity>();
    for (const row of rows) {
      if (getContentBlockDefinition(row.slug) && row.body.trim()) {
        byLocale.set(`${row.slug}:${row.locale}`, row);
      }
    }

    const blocks: Record<string, { title: string; body: string; isFallback: boolean }> = {};
    for (const definition of CONTENT_BLOCK_DEFINITIONS) {
      const wanted = byLocale.get(`${definition.slug}:${locale}`);
      const fallback = byLocale.get(`${definition.slug}:${DEFAULT_LOCALE}`);
      const row = wanted ?? fallback;
      if (row) {
        blocks[definition.slug] = { title: row.title, body: row.body, isFallback: row.locale !== locale };
      }
    }

    return { locale, blocks };
  }

  /**
   * Every block in every locale, grouped for the console.
   *
   * Each slug carries one entry per supported locale rather than one per existing row, so an
   * untranslated language shows as an empty editor to fill in rather than being absent from
   * the screen entirely.
   */
  async listForAdmin() {
    const rows = await this.blockRepository.find();
    const byKey = new Map(rows.map((row) => [`${row.slug}:${row.locale}`, row]));

    const groups = new Map<string, unknown[]>();

    for (const definition of CONTENT_BLOCK_DEFINITIONS) {
      const described = {
        slug: definition.slug,
        group: definition.group,
        description: definition.description,
        location: definition.location,
        legal: Boolean(definition.legal),
        locales: SUPPORTED_LOCALES.map((locale) => {
          const row = byKey.get(`${definition.slug}:${locale}`);
          return {
            locale,
            title: row?.title ?? (locale === DEFAULT_LOCALE ? definition.title : ''),
            body: row?.body ?? '',
            draftBody: row?.draftBody ?? '',
            status: row?.status ?? 'draft',
            hasUnpublishedChanges: Boolean(row && row.draftBody.trim() && row.draftBody !== row.body),
            publishedAt: row?.publishedAt?.toISOString() ?? null,
            updatedAt: row?.updatedAt?.toISOString() ?? null,
            updatedByEmail: row?.updatedByEmail ?? null,
            // Nothing published in this language, so the public site serves English here.
            usesFallback: !row || row.status !== 'published' || !row.body.trim(),
          };
        }),
      };

      const existing = groups.get(definition.group) ?? [];
      existing.push(described);
      groups.set(definition.group, existing);
    }

    return {
      locales: SUPPORTED_LOCALES,
      defaultLocale: DEFAULT_LOCALE,
      groups: Array.from(groups.entries()).map(([group, blocks]) => ({ group, blocks })),
    };
  }

  private async load(slug: string, locale: Locale) {
    const definition = this.requireDefinition(slug);
    const existing = await this.blockRepository.findOne({ where: { slug, locale } });

    return (
      existing ??
      this.blockRepository.create({
        slug,
        locale,
        // A new Spanish row starts with an empty title rather than the English one, so a
        // forgotten translation is visible instead of looking deliberate.
        title: locale === DEFAULT_LOCALE ? definition.title : '',
        body: '',
        draftBody: '',
        status: 'draft',
      })
    );
  }

  /** Saves without publishing. The live site is untouched. */
  async saveDraft(slug: string, draftBody: string, title: string | undefined, context: AdminAuditContext, locale: Locale = DEFAULT_LOCALE) {
    const block = await this.load(slug, locale);
    block.draftBody = draftBody;
    if (title?.trim()) {
      block.title = title.trim();
    }
    block.updatedByAdminId = context.adminUserId;
    block.updatedByEmail = context.adminEmail;

    const saved = await this.blockRepository.save(block);
    await this.audit(context, 'content_block_draft_saved', slug, { locale, length: draftBody.length });

    return this.describeOne(saved);
  }

  /** Promotes the draft to live. This is the action users see. */
  async publish(slug: string, context: AdminAuditContext, locale: Locale = DEFAULT_LOCALE) {
    const definition = this.requireDefinition(slug);
    const block = await this.load(slug, locale);

    if (!block.draftBody.trim()) {
      throw new BadRequestException('There is no draft to publish. Save some content first.');
    }

    const previousLength = block.body.length;
    block.body = block.draftBody;
    block.status = 'published';
    block.publishedAt = new Date();
    block.updatedByAdminId = context.adminUserId;
    block.updatedByEmail = context.adminEmail;

    const saved = await this.blockRepository.save(block);
    await this.audit(context, 'content_block_published', slug, {
      locale,
      legal: Boolean(definition.legal),
      previousLength,
      newLength: saved.body.length,
    });

    return this.describeOne(saved);
  }

  /** Reverts to the copy shipped in the component by taking the block out of service. */
  async unpublish(slug: string, context: AdminAuditContext, locale: Locale = DEFAULT_LOCALE) {
    const block = await this.load(slug, locale);
    block.status = 'draft';
    block.updatedByAdminId = context.adminUserId;
    block.updatedByEmail = context.adminEmail;

    const saved = await this.blockRepository.save(block);
    await this.audit(context, 'content_block_unpublished', slug, { locale });

    return this.describeOne(saved);
  }

  private describeOne(block: ContentBlockEntity) {
    const definition = getContentBlockDefinition(block.slug);

    return {
      slug: block.slug,
      locale: block.locale,
      group: definition?.group ?? 'Other',
      title: block.title,
      description: definition?.description ?? '',
      location: definition?.location ?? '',
      legal: Boolean(definition?.legal),
      body: block.body,
      draftBody: block.draftBody,
      status: block.status,
      hasUnpublishedChanges: Boolean(block.draftBody.trim() && block.draftBody !== block.body),
      publishedAt: block.publishedAt?.toISOString() ?? null,
      updatedAt: block.updatedAt?.toISOString() ?? null,
      updatedByEmail: block.updatedByEmail,
      usesFallback: block.status !== 'published' || !block.body.trim(),
    };
  }

  private async audit(context: AdminAuditContext, action: string, slug: string, metadata: Record<string, unknown>) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType: 'content_block',
          resourceId: null,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { slug, ...metadata },
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write content audit entry "${action}": ${(error as Error).message}`);
    }
  }
}
