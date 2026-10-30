import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  BadRequestException,
  Patch,
  Post,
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
import {
  ALLOWED_PROFILE_PHOTO_MIME_TYPES,
  MAX_PROFILE_PHOTO_BYTES,
  StorageUploadFile,
} from '../storage/types';
import { AuthSessionUser } from '../auth/auth.types';
import { CreateCareProfileDto } from './dto/create-care-profile.dto';
import { UpdateCareProfileDto } from './dto/update-care-profile.dto';
import { ProfilesService } from './profiles.service';

@ApiTags('profiles')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('profiles')
export class ProfilesController {
  constructor(private readonly profilesService: ProfilesService) {}

  @Get()
  listProfiles(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.profilesService.listProfiles(user.id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    }, user.fullName);
  }

  @Post()
  createProfile(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: CreateCareProfileDto,
    @Req() request: Request,
  ) {
    return this.profilesService.createProfile(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id')
  getProfile(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.profilesService.getProfile(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateProfile(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateCareProfileDto,
    @Req() request: Request,
  ) {
    return this.profilesService.updateProfile(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteProfile(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.profilesService.deleteProfile(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/photo')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: MAX_PROFILE_PHOTO_BYTES },
      fileFilter: (_request, file, callback) => {
        if (!ALLOWED_PROFILE_PHOTO_MIME_TYPES.has(file.mimetype)) {
          callback(new BadRequestException('Only JPEG, PNG, and WebP images are allowed.'), false);
          return;
        }

        callback(null, true);
      },
    }),
  )
  uploadPhoto(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @UploadedFile() file: StorageUploadFile | undefined,
    @Req() request: Request,
  ) {
    if (!file) {
      throw new BadRequestException('Please select a JPEG, PNG, or WebP image under 10MB.');
    }

    return this.profilesService.uploadProfilePhoto(user.id, id, file, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id/photo')
  deletePhoto(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.profilesService.deleteProfilePhoto(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
