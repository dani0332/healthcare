import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { ListMedicationsQueryDto } from './dto/list-medications-query.dto';
import { UpdateMedicationStatusDto } from './dto/update-medication-status.dto';
import { UpdateMedicationDto } from './dto/update-medication.dto';
import { MedicationsService } from './medications.service';

@ApiTags('medications')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('medications')
export class MedicationsController {
  constructor(private readonly medicationsService: MedicationsService) {}

  @Get()
  listMedications(@CurrentUser() user: AuthSessionUser, @Query() query: ListMedicationsQueryDto, @Req() request: Request) {
    return this.medicationsService.listMedications(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createMedication(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateMedicationDto, @Req() request: Request) {
    return this.medicationsService.createMedication(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id')
  getMedication(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.medicationsService.getMedication(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateMedication(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateMedicationDto,
    @Req() request: Request,
  ) {
    return this.medicationsService.updateMedication(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id/status')
  updateMedicationStatus(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateMedicationStatusDto,
    @Req() request: Request,
  ) {
    return this.medicationsService.updateMedicationStatus(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteMedication(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.medicationsService.deleteMedication(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
