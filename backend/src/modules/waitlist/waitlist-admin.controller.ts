import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Query, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request, Response } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminAuditContext, AdminSessionUser } from '../admin-auth/admin-auth.types';
import { ListWaitlistQueryDto } from './dto/list-waitlist-query.dto';
import { UpdateWaitlistEntryDto } from './dto/update-waitlist-entry.dto';
import { WaitlistAdminService } from './waitlist-admin.service';

/**
 * Waitlist management for the admin console.
 *
 * Separate from the public `WaitlistController` so the two never share a guard chain by
 * accident: that one must stay open to anonymous visitors, every route here is behind an
 * admin session plus an explicit permission.
 */
@ApiTags('admin-waitlist')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin/waitlist')
export class WaitlistAdminController {
  constructor(private readonly waitlistAdminService: WaitlistAdminService) {}

  private context(admin: AdminSessionUser, request: Request): AdminAuditContext {
    return {
      adminUserId: admin.id,
      adminEmail: admin.email,
      adminFullName: admin.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    };
  }

  @Get()
  @RequirePermissions('waitlist.read')
  @ApiOperation({ summary: 'List waitlist sign-ups with counts, search, and status filter.' })
  list(@Query() query: ListWaitlistQueryDto) {
    return this.waitlistAdminService.list(query);
  }

  @Get('stats')
  @RequirePermissions('waitlist.read')
  @ApiOperation({ summary: 'Totals only — how many people are waiting, by status.' })
  stats() {
    return this.waitlistAdminService.stats();
  }

  /**
   * Streams a CSV rather than JSON, so the browser saves a file instead of the console
   * having to rebuild one. Declared before `:id` would be — Nest matches in declaration
   * order, and `export` is a valid-looking path segment.
   */
  @Get('export')
  @RequirePermissions('waitlist.export')
  @ApiOperation({ summary: 'Download the current filter as a CSV file.' })
  async export(
    @CurrentAdmin() admin: AdminSessionUser,
    @Query() query: ListWaitlistQueryDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const { filename, csv } = await this.waitlistAdminService.exportCsv(query, this.context(admin, request));

    response.setHeader('Content-Type', 'text/csv; charset=utf-8');
    response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);

    return csv;
  }

  @Patch(':id')
  @RequirePermissions('waitlist.write')
  @ApiOperation({ summary: 'Change a sign-up’s status or internal note.' })
  update(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateWaitlistEntryDto,
    @Req() request: Request,
  ) {
    return this.waitlistAdminService.update(id, dto, this.context(admin, request));
  }

  @Delete(':id')
  @RequirePermissions('waitlist.write')
  @ApiOperation({ summary: 'Remove a sign-up. Soft delete — the address can join again later.' })
  remove(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string, @Req() request: Request) {
    return this.waitlistAdminService.remove(id, this.context(admin, request));
  }
}
