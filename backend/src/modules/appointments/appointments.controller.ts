import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../storage/types';
import { AppointmentsService } from './appointments.service';
import { CalendarFeedService } from './calendar-feed.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { UpcomingAppointmentsQueryDto } from './dto/upcoming-appointments-query.dto';
import { RescheduleAppointmentDto } from './dto/reschedule-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { SearchSpecialtiesDto } from './dto/search-specialties.dto';

@ApiTags('appointments')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('appointments')
export class AppointmentsController {
  constructor(
    private readonly appointmentsService: AppointmentsService,
    private readonly calendarFeedService: CalendarFeedService,
  ) {}

  @Get()
  listAppointments(@CurrentUser() user: AuthSessionUser, @Query() query: ListAppointmentsQueryDto, @Req() request: Request) {
    return this.appointmentsService.listAppointments(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get('upcoming')
  getUpcomingAppointments(@CurrentUser() user: AuthSessionUser, @Query() query: UpcomingAppointmentsQueryDto, @Req() request: Request) {
    return this.appointmentsService.getUpcomingAppointments(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createAppointment(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateAppointmentDto, @Req() request: Request) {
    return this.appointmentsService.createAppointment(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('specialties/search')
  searchSpecialties(@Body() dto: SearchSpecialtiesDto) {
    return this.appointmentsService.searchSpecialties(dto.q);
  }

  // --- Calendar subscription ---------------------------------------------

  @Get('calendar/subscription')
  getCalendarSubscription(@CurrentUser() user: AuthSessionUser) {
    return this.calendarFeedService.getSubscription(user.id);
  }

  @Post('calendar/subscription/rotate')
  rotateCalendarSubscription(@CurrentUser() user: AuthSessionUser) {
    return this.calendarFeedService.rotateToken(user.id);
  }


  @Get(':id')
  getAppointment(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.appointmentsService.getAppointment(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateAppointment(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: UpdateAppointmentDto, @Req() request: Request) {
    return this.appointmentsService.updateAppointment(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/attachment')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadAppointmentAttachment(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @UploadedFile() file: BufferedUploadFile | undefined,
    @Req() request: Request,
  ) {
    return this.appointmentsService.uploadAppointmentAttachment(user.id, id, file, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  /**
   * Its own route rather than a PATCH of the date, because rescheduling also returns the
   * appointment to `upcoming` and re-arms its reminder — rules a generic field edit has no
   * business applying.
   */
  @Patch(':id/reschedule')
  rescheduleAppointment(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: RescheduleAppointmentDto,
    @Req() request: Request,
  ) {
    return this.appointmentsService.rescheduleAppointment(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteAppointment(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Req() request: Request,
    /** `series` also removes the later occurrences of a repeating appointment. */
    @Query('scope') scope?: 'occurrence' | 'series',
  ) {
    return this.appointmentsService.deleteAppointment(
      user.id,
      id,
      {
        userId: user.id,
        userEmail: user.email,
        userFullName: user.fullName,
        ipAddress: resolveClientIp(request),
        userAgent: request.headers['user-agent'] ?? null,
      },
      scope === 'series' ? 'series' : 'occurrence',
    );
  }
}
