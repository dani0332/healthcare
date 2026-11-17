import { Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards, Body } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { QrService } from './qr.service';
import { UpdateQrVisibilityDto } from './dto/update-qr-visibility.dto';
import { UpdateQrSettingsDto } from './dto/update-qr-settings.dto';

function toAuditContext(request: Request, user?: AuthSessionUser | null) {
  return {
    userId: user?.id ?? null,
    userEmail: user?.email ?? null,
    userFullName: user?.fullName ?? null,
    ipAddress: resolveClientIp(request),
    userAgent: request.headers['user-agent'] ?? null,
  };
}

@ApiTags('qr')
@Controller('qr')
export class QrController {
  constructor(private readonly qrService: QrService) {}

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  @Get(':profileId/visibility')
  getVisibility(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Req() request: Request,
  ) {
    return this.qrService.getVisibility(user.id, profileId, toAuditContext(request, user));
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  @Patch(':profileId/visibility')
  updateVisibility(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() dto: UpdateQrVisibilityDto,
    @Req() request: Request,
  ) {
    return this.qrService.updateVisibility(user.id, profileId, dto, toAuditContext(request, user));
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  @Patch(':profileId/settings')
  updateSettings(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Body() dto: UpdateQrSettingsDto,
    @Req() request: Request,
  ) {
    return this.qrService.updateSettings(user.id, profileId, dto, toAuditContext(request, user));
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  @Post(':profileId/regenerate-token')
  regenerateToken(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Req() request: Request,
  ) {
    return this.qrService.regenerateToken(user.id, profileId, toAuditContext(request, user));
  }

  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard('jwt'))
  @Get(':profileId/card')
  getCard(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId', new ParseUUIDPipe()) profileId: string,
    @Req() request: Request,
  ) {
    return this.qrService.getCard(user.id, profileId, toAuditContext(request, user));
  }

  @Get('emergency/:token')
  getEmergencyCard(@Param('token') token: string, @Req() request: Request) {
    return this.qrService.getEmergencyCard(token, toAuditContext(request));
  }
}
