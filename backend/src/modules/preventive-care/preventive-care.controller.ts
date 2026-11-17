import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CreatePreventiveCareDto } from './dto/create-preventive-care.dto';
import { ListPreventiveCareAlertsQueryDto } from './dto/list-preventive-care-alerts-query.dto';
import { MarkPreventiveCareDoneDto } from './dto/mark-preventive-care-done.dto';
import { SnoozePreventiveCareDto } from './dto/snooze-preventive-care.dto';
import { UpdatePreventiveCareDto } from './dto/update-preventive-care.dto';
import { PreventiveCareService } from './preventive-care.service';

@ApiTags('preventive-care')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('preventive-care')
export class PreventiveCareController {
  constructor(private readonly preventiveCareService: PreventiveCareService) {}

  @Get(':profileId')
  listForProfile(@CurrentUser() user: AuthSessionUser, @Param('profileId') profileId: string, @Req() request: Request) {
    return this.preventiveCareService.listForProfile(user.id, profileId, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':profileId/alerts')
  listAlerts(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId') profileId: string,
    @Query() query: ListPreventiveCareAlertsQueryDto,
    @Req() request: Request,
  ) {
    return this.preventiveCareService.listAlerts(user.id, profileId, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createPreventiveCare(@CurrentUser() user: AuthSessionUser, @Body() dto: CreatePreventiveCareDto, @Req() request: Request) {
    return this.preventiveCareService.createPreventiveCare(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updatePreventiveCare(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: UpdatePreventiveCareDto, @Req() request: Request) {
    return this.preventiveCareService.updatePreventiveCare(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/complete')
  markDone(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: MarkPreventiveCareDoneDto, @Req() request: Request) {
    return this.preventiveCareService.markDone(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/snooze')
  snooze(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: SnoozePreventiveCareDto, @Req() request: Request) {
    return this.preventiveCareService.snooze(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deletePreventiveCare(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.preventiveCareService.deletePreventiveCare(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
