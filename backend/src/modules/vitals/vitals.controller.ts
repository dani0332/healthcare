import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CreateVitalDto } from './dto/create-vital.dto';
import { ListVitalsQueryDto } from './dto/list-vitals-query.dto';
import { UpdateVitalDto } from './dto/update-vital.dto';
import { VitalTrendQueryDto } from './dto/vital-trend-query.dto';
import { VitalsService } from './vitals.service';

@ApiTags('vitals')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('vitals')
export class VitalsController {
  constructor(private readonly vitalsService: VitalsService) {}

  @Get()
  listVitals(@CurrentUser() user: AuthSessionUser, @Query() query: ListVitalsQueryDto, @Req() request: Request) {
    return this.vitalsService.listVitals(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createVital(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateVitalDto, @Req() request: Request) {
    return this.vitalsService.createVital(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get('trends')
  getTrends(@CurrentUser() user: AuthSessionUser, @Query() query: VitalTrendQueryDto, @Req() request: Request) {
    return this.vitalsService.getVitalTrends(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id')
  getVital(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.vitalsService.getVital(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateVital(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: UpdateVitalDto, @Req() request: Request) {
    return this.vitalsService.updateVital(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteVital(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.vitalsService.deleteVital(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
