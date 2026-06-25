import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../storage/types';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { ImportMedicationsDto } from './dto/import-medications.dto';
import { ListMedicationsQueryDto } from './dto/list-medications-query.dto';
import { MedicationDetailsDto } from './dto/medication-details.dto';
import { RecordMedicationDoseDto } from './dto/record-medication-dose.dto';
import { SearchMedicationsDto } from './dto/search-medications.dto';
import { TodayDoseQueryDto } from './dto/today-dose-query.dto';
import { UpdateMedicationStatusDto } from './dto/update-medication-status.dto';
import { UpdateMedicationDto } from './dto/update-medication.dto';
import { MedicationsService } from './medications.service';

type DoseHistoryQuery = {
  profileId?: string;
  startDate?: string;
  endDate?: string;
};

type InteractionCheckBody = {
  medications?: Array<{ id?: string; name?: string }>;
};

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

  @Post('import')
  importMedications(@CurrentUser() user: AuthSessionUser, @Body() dto: ImportMedicationsDto, @Req() request: Request) {
    return this.medicationsService.importMedications(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get('dose-history')
  getDoseHistory(@CurrentUser() user: AuthSessionUser, @Query() query: DoseHistoryQuery, @Req() request: Request) {
    return this.medicationsService.getDoseHistory(user.id, query.profileId ?? '', query.startDate ?? '', query.endDate ?? '', {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('interactions')
  checkInteractions(@CurrentUser() user: AuthSessionUser, @Body() body: InteractionCheckBody, @Req() request: Request) {
    return this.medicationsService.checkInteractions(user.id, body.medications ?? [], {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('search')
  searchMedicationNames(@Body() dto: SearchMedicationsDto) {
    return this.medicationsService.searchMedicationNames(dto.q);
  }

  @Post('details')
  getMedicationDetails(@Body() dto: MedicationDetailsDto) {
    return this.medicationsService.getMedicationDetails(dto.name);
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

  @Get(':id/today-dose-count')
  getTodayDoseCount(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Query() query: TodayDoseQueryDto, @Req() request: Request) {
    return this.medicationsService.getTodayDoseCount(user.id, id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id/today-doses')
  getTodayDoses(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Query() query: TodayDoseQueryDto, @Req() request: Request) {
    return this.medicationsService.getTodayDoses(user.id, id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/doses')
  recordDose(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: RecordMedicationDoseDto,
    @Req() request: Request,
  ) {
    return this.medicationsService.recordDose(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id/doses/:doseId')
  undoDose(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Param('doseId') doseId: string,
    @Req() request: Request,
  ) {
    return this.medicationsService.undoDose(user.id, id, doseId, {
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

  @Post(':id/attachment')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadMedicationAttachment(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @UploadedFile() file: BufferedUploadFile | undefined,
    @Req() request: Request,
  ) {
    return this.medicationsService.uploadMedicationAttachment(user.id, id, file, {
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
