import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { UpdateCaregiverGuideProgressDto } from './dto/update-caregiver-guide-progress.dto';
import { CaregiverGuideService } from './caregiver-guide.service';

@ApiTags('caregiver-guide')
@ApiBearerAuth('access-token')
@Controller('caregiver-guide')
export class CaregiverGuideController {
  constructor(private readonly caregiverGuideService: CaregiverGuideService) {}

  @Get('content')
  @UseGuards(AuthGuard('jwt'))
  getContent() {
    return this.caregiverGuideService.getContent();
  }

  @Get('progress')
  @UseGuards(AuthGuard('jwt'))
  getProgress(@CurrentUser() user: AuthSessionUser, @Req() request: Request) {
    return this.caregiverGuideService.getProgress(user.id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch('progress')
  @UseGuards(AuthGuard('jwt'))
  updateProgress(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: UpdateCaregiverGuideProgressDto,
    @Req() request: Request,
  ) {
    return this.caregiverGuideService.updateProgress(user.id, dto.completedItems, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
