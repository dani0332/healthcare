import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { CONTENT_BLOCK_DEFINITIONS, getContentBlockDefinition } from './content-blocks.registry';
import { ContentBlockEntity } from './entities/content-block.entity';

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
   */
  async getPublished(slug: string) {
    if (!getContentBlockDefinition(slug)) {
      return null;
    }

    const row = await this.blockRepository.findOne({ where: { slug } });

    if (!row || row.status !== 'published' || !row.body.trim()) {
      return null;
    }

    return {
      slug: row.slug,
      title: row.title,
      body: row.body,
      publishedAt: row.publishedAt?.toISOString() ?? null,
    };
  }

  async listPublished() {
    const rows = await this.blockRepository.find({ where: { status: 'published' } });

    const blocks: Record<string, { title: string; body: string }> = {};
    for (const row of rows) {
      if (getContentBlockDefinition(row.slug) && row.body.trim()) {
        blocks[row.slug] = { title: row.title, body: row.body };
      }
    }

    return { blocks };
  }

  async listForAdmin() {
    const rows = await this.blockRepository.find();
    const bySlug = new Map(rows.map((row) => [row.slug, row]));

    const groups = new Map<string, unknown[]>();

    for (const definition of CONTENT_BLOCK_DEFINITIONS) {
      const row = bySlug.get(definition.slug);
      const described = {
        slug: definition.slug,
        group: definition.group,
        title: row?.title ?? definition.title,
        description: definition.description,
        location: definition.location,
        legal: Boolean(definition.legal),
        body: row?.body ?? '',
        draftBody: row?.draftBody ?? '',
        status: row?.status ?? 'draft',
        hasUnpublishedChanges: Boolean(row && row.draftBody.trim() && row.draftBody !== row.body),
        publishedAt: row?.publishedAt?.toISOString() ?? null,
        updatedAt: row?.updatedAt?.toISOString() ?? null,
        updatedByEmail: row?.updatedByEmail ?? null,
        usesFallback: !row || row.status !== 'published' || !row.body.trim(),
      };

      const existing = groups.get(definition.group) ?? [];
      existing.push(described);
      groups.set(definition.group, existing);
    }

    return { groups: Array.from(groups.entries()).map(([group, blocks]) => ({ group, blocks })) };
  }

  private async load(slug: string) {
    const definition = this.requireDefinition(slug);
    const existing = await this.blockRepository.findOne({ where: { slug } });

    return (
      existing ??
      this.blockRepository.create({
        slug,
        title: definition.title,
        body: '',
        draftBody: '',
        status: 'draft',
      })
    );
  }

  /** Saves without publishing. The live site is untouched. */
  async saveDraft(slug: string, draftBody: string, title: string | undefined, context: AdminAuditContext) {
    const block = await this.load(slug);
    block.draftBody = draftBody;
    if (title?.trim()) {
      block.title = title.trim();
    }
    block.updatedByAdminId = context.adminUserId;
    block.updatedByEmail = context.adminEmail;

    const saved = await this.blockRepository.save(block);
    await this.audit(context, 'content_block_draft_saved', slug, { length: draftBody.length });

    return this.describeOne(saved);
  }

  /** Promotes the draft to live. This is the action users see. */
  async publish(slug: string, context: AdminAuditContext) {
    const definition = this.requireDefinition(slug);
    const block = await this.load(slug);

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
      legal: Boolean(definition.legal),
      previousLength,
      newLength: saved.body.length,
    });

    return this.describeOne(saved);
  }

  /** Reverts to the copy shipped in the component by taking the block out of service. */
  async unpublish(slug: string, context: AdminAuditContext) {
    const block = await this.load(slug);
    block.status = 'draft';
    block.updatedByAdminId = context.adminUserId;
    block.updatedByEmail = context.adminEmail;

    const saved = await this.blockRepository.save(block);
    await this.audit(context, 'content_block_unpublished', slug, {});

    return this.describeOne(saved);
  }

  private describeOne(block: ContentBlockEntity) {
    const definition = getContentBlockDefinition(block.slug);

    return {
      slug: block.slug,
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
