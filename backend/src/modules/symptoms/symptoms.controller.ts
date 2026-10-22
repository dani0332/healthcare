import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Param,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../storage/types';
import { CreateSymptomDto } from './dto/create-symptom.dto';
import { ListSymptomsQueryDto } from './dto/list-symptoms-query.dto';
import { UpdateSymptomDto } from './dto/update-symptom.dto';
import { SymptomsService } from './symptoms.service';

@ApiTags('symptoms')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('symptoms')
export class SymptomsController {
  constructor(private readonly symptomsService: SymptomsService) {}

  @Get()
  listSymptoms(@CurrentUser() user: AuthSessionUser, @Query() query: ListSymptomsQueryDto, @Req() request: Request) {
    return this.symptomsService.listSymptoms(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createSymptom(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateSymptomDto, @Req() request: Request) {
    return this.symptomsService.createSymptom(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id')
  getSymptom(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.symptomsService.getSymptom(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateSymptom(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateSymptomDto,
    @Req() request: Request,
  ) {
    return this.symptomsService.updateSymptom(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id/photo-url')
  getSymptomPhotoUrl(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.symptomsService.getSymptomPhotoUrl(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/photos')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadSymptomPhoto(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @UploadedFile() file: BufferedUploadFile | undefined,
    @Req() request: Request,
  ) {
    return this.symptomsService.uploadSymptomPhoto(user.id, id, file, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id/photos/:photoId')
  deleteSymptomPhoto(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Param('photoId') photoId: string,
    @Req() request: Request,
  ) {
    return this.symptomsService.deleteSymptomPhoto(user.id, id, photoId, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteSymptom(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.symptomsService.deleteSymptom(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
