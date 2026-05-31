import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { Request } from 'express';
import { getEnvironment } from '../../config/environment';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { UsersService } from './users.service';
import { UpdateMeDto } from './dto/update-me.dto';
import { UpdatePreferencesDto } from './dto/update-preferences.dto';
import { UpdateGuideProgressDto } from './dto/update-guide-progress.dto';
import { AcceptTermsDto } from './dto/accept-terms.dto';
import { AuthSessionUser } from '../auth/auth.types';

@ApiTags('users')
@ApiBearerAuth('access-token')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  me(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard('jwt'))
  updateMe(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdateMeDto) {
    return this.usersService.updateMe(user.id, dto);
  }

  @Get('me/preferences')
  @UseGuards(AuthGuard('jwt'))
  getPreferences(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getPreferences(user.id);
  }

  @Patch('me/preferences')
  @UseGuards(AuthGuard('jwt'))
  updatePreferences(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdatePreferencesDto) {
    return this.usersService.updatePreferences(user.id, dto);
  }

  @Get('me/guide-progress')
  @UseGuards(AuthGuard('jwt'))
  getGuideProgress(@CurrentUser() user: AuthSessionUser) {
    return this.usersService.getGuideProgress(user.id);
  }

  @Patch('me/guide-progress')
  @UseGuards(AuthGuard('jwt'))
  updateGuideProgress(@CurrentUser() user: AuthSessionUser, @Body() dto: UpdateGuideProgressDto) {
    return this.usersService.updateGuideProgress(user.id, dto);
  }

  @Post('me/accept-terms')
  @UseGuards(AuthGuard('jwt'))
  acceptTerms(@CurrentUser() user: AuthSessionUser, @Body() dto: AcceptTermsDto, @Req() request: Request) {
    const termsVersion = dto.termsVersion ?? getEnvironment().appTermsVersion;
    return this.usersService.acceptTerms(user.id, termsVersion, request.ip);
  }
}
