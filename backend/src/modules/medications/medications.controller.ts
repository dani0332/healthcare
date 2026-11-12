import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../storage/types';
import { CompleteDoseDto } from './dto/complete-dose.dto';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { DoseListQueryDto } from './dto/dose-list-query.dto';
import { DoseQueryDto } from './dto/dose-query.dto';
import { EditDoseLogDto } from './dto/edit-dose-log.dto';
import { ImportMedicationsDto } from './dto/import-medications.dto';
import { ListMedicationsQueryDto } from './dto/list-medications-query.dto';
import { MedicationDetailsDto } from './dto/medication-details.dto';
import { RecordMedicationDoseDto } from './dto/record-medication-dose.dto';
import { SearchMedicationsDto } from './dto/search-medications.dto';
import { SkipDoseDto } from './dto/skip-dose.dto';
import { TodayDoseQueryDto } from './dto/today-dose-query.dto';
import { UpcomingDosesQueryDto } from './dto/upcoming-doses-query.dto';
import { UpdateMedicationStatusDto } from './dto/update-medication-status.dto';
import { UpdateMedicationDto } from './dto/update-medication.dto';
import { MedicationsService } from './medications.service';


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
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createMedication(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateMedicationDto, @Req() request: Request) {
    return this.medicationsService.createMedication(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('import')
  importMedications(@CurrentUser() user: AuthSessionUser, @Body() dto: ImportMedicationsDto, @Req() request: Request) {
    return this.medicationsService.importMedications(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get('frequencies')
  listFrequencies() {
    return this.medicationsService.listFrequencies();
  }

  @Get('upcoming-doses')
  getUpcomingDoses(@CurrentUser() user: AuthSessionUser, @Query() query: UpcomingDosesQueryDto, @Req() request: Request) {
    return this.medicationsService.getUpcomingDoses(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /**
   * One profile's doses across every medication. Renamed from `dose-history`.
   *
   * Sits beside `GET /:id/doses`, which is the same thing scoped to one medication — the
   * path shape is the only thing distinguishing them, so read it carefully in a log.
   */
  @Get('doses')
  listProfileDoses(@CurrentUser() user: AuthSessionUser, @Query() query: DoseListQueryDto, @Req() request: Request) {
    return this.medicationsService.listProfileDoses(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('interactions')
  checkInteractions(@CurrentUser() user: AuthSessionUser, @Body() body: InteractionCheckBody, @Req() request: Request) {
    return this.medicationsService.checkInteractions(user.id, body.medications ?? [], {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /** @deprecated Fed a client-side daily cap that no longer exists once doses are pre-scheduled. */
  @ApiOperation({ deprecated: true, summary: 'Deprecated — the daily dose cap no longer exists.' })
  @Get(':id/today-dose-count')
  getTodayDoseCount(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Query() query: TodayDoseQueryDto, @Req() request: Request) {
    return this.medicationsService.getTodayDoseCount(user.id, id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id/doses')
  getDoses(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Query() query: DoseQueryDto, @Req() request: Request) {
    return this.medicationsService.getDoses(user.id, id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /**
   * Mark a scheduled dose taken. The dose is named in the path, so there is no ad-hoc
   * branch here — `POST /:id/doses` covers logging something unscheduled.
   *
   * Returns **409** when the slot was already actioned, not 404: the row exists and only
   * its state moved.
   */
  @Patch(':id/doses/:doseId/complete')
  completeDose(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Param('doseId') doseId: string,
    @Body() dto: CompleteDoseDto,
    @Req() request: Request,
  ) {
    return this.medicationsService.completeDose(user.id, id, doseId, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /** Decline a scheduled dose, with a reason. `takenAt` stays null — a skip is not a take. */
  @Patch(':id/doses/:doseId/skip')
  skipDose(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Param('doseId') doseId: string,
    @Body() dto: SkipDoseDto,
    @Req() request: Request,
  ) {
    return this.medicationsService.skipDose(user.id, id, doseId, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /**
   * Correct an entry in the log — the Medications page's edit action.
   *
   * Separate from `complete` and `skip` because it is allowed to overwrite a dose that has
   * already been actioned, which those two refuse by design.
   */
  @Patch(':id/doses/:doseId')
  editDoseLog(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Param('doseId') doseId: string,
    @Body() dto: EditDoseLogDto,
    @Req() request: Request,
  ) {
    return this.medicationsService.editDoseLog(user.id, id, doseId, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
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
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteMedication(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.medicationsService.deleteMedication(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
