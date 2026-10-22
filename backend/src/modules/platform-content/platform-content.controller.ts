import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminAuditContext, AdminSessionUser } from '../admin-auth/admin-auth.types';
import { CatalogsService } from './catalogs.service';
import { ContentBlocksService } from './content-blocks.service';
import { PlansAdminService } from './plans-admin.service';
import { SaveContentDraftDto } from './dto/content.dto';
import { SaveGuideDocumentDto, UpsertFrequencyDto, UpsertPreventiveRuleDto } from './dto/catalog.dto';
import { UpdatePlanDto } from './dto/plan.dto';
import { resolveLocale } from './locales';

function auditContext(admin: AdminSessionUser, request: Request): AdminAuditContext {
  return {
    adminUserId: admin.id,
    adminEmail: admin.email,
    adminFullName: admin.fullName,
    ipAddress: resolveClientIp(request),
    userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
  };
}

@ApiTags('admin-content')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin/content')
export class PlatformContentController {
  constructor(
    private readonly contentBlocksService: ContentBlocksService,
    private readonly catalogsService: CatalogsService,
    private readonly plansAdminService: PlansAdminService,
  ) {}

  // --- Content blocks -----------------------------------------------------

  @Get('blocks')
  @RequirePermissions('content.read')
  listBlocks() {
    return this.contentBlocksService.listForAdmin();
  }

  @Patch('blocks/:slug')
  @RequirePermissions('content.write')
  saveDraft(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('slug') slug: string,
    @Query('locale') locale: string | undefined,
    @Body() dto: SaveContentDraftDto,
    @Req() request: Request,
  ) {
    return this.contentBlocksService.saveDraft(slug, dto.draftBody, dto.title, auditContext(admin, request), resolveLocale(locale));
  }

  /** Separate permission from `content.write`: drafting is not the same as going live. */
  @Post('blocks/:slug/publish')
  @RequirePermissions('content.publish')
  publish(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('slug') slug: string,
    @Query('locale') locale: string | undefined,
    @Req() request: Request,
  ) {
    return this.contentBlocksService.publish(slug, auditContext(admin, request), resolveLocale(locale));
  }

  @Post('blocks/:slug/unpublish')
  @RequirePermissions('content.publish')
  unpublish(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('slug') slug: string,
    @Query('locale') locale: string | undefined,
    @Req() request: Request,
  ) {
    return this.contentBlocksService.unpublish(slug, auditContext(admin, request), resolveLocale(locale));
  }

  // --- Catalogs -----------------------------------------------------------

  @Get('catalogs/frequencies')
  @RequirePermissions('catalogs.read')
  listFrequencies() {
    return this.catalogsService.listFrequenciesForAdmin();
  }

  @Patch('catalogs/frequencies/:key')
  @RequirePermissions('catalogs.write')
  upsertFrequency(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('key') key: string,
    @Body() dto: UpsertFrequencyDto,
    @Req() request: Request,
  ) {
    return this.catalogsService.upsertFrequency(key, dto as never, auditContext(admin, request));
  }

  @Delete('catalogs/frequencies/:key')
  @RequirePermissions('catalogs.write')
  deactivateFrequency(@CurrentAdmin() admin: AdminSessionUser, @Param('key') key: string, @Req() request: Request) {
    return this.catalogsService.deleteFrequency(key, auditContext(admin, request));
  }

  @Get('catalogs/preventive-rules')
  @RequirePermissions('catalogs.read')
  listRules() {
    return this.catalogsService.listRulesForAdmin();
  }

  /**
   * Screening ages and intervals are clinical recommendations, so this needs
   * `settings.clinical` rather than the ordinary catalog write permission.
   */
  @Patch('catalogs/preventive-rules/:id')
  @RequirePermissions('settings.clinical')
  upsertRule(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id') id: string,
    @Body() dto: UpsertPreventiveRuleDto,
    @Req() request: Request,
  ) {
    return this.catalogsService.upsertRule(id, dto as never, auditContext(admin, request));
  }

  @Get('catalogs/guide')
  @RequirePermissions('catalogs.read')
  listGuide() {
    return this.catalogsService.listGuideForAdmin();
  }

  @Patch('catalogs/guide/:key')
  @RequirePermissions('catalogs.write')
  saveGuide(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('key') key: 'checklist' | 'resources',
    @Body() dto: SaveGuideDocumentDto,
    @Req() request: Request,
  ) {
    return this.catalogsService.saveGuideDocument(key, dto.content, auditContext(admin, request));
  }

  // --- Plans --------------------------------------------------------------

  @Get('plans')
  @RequirePermissions('subscriptions.read')
  listPlans() {
    return this.plansAdminService.list();
  }

  @Patch('plans/:key')
  @RequirePermissions('subscriptions.write')
  updatePlan(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('key') key: string,
    @Body() dto: UpdatePlanDto,
    @Req() request: Request,
  ) {
    return this.plansAdminService.update(key, dto, auditContext(admin, request));
  }
}
