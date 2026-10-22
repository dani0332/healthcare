import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { CareFeedService } from './care-feed.service';
import { CreateCareFeedNoteDto } from './dto/create-care-feed-note.dto';
import { ListCareFeedQueryDto } from './dto/list-care-feed-query.dto';
import { ListWellWishesQueryDto } from './dto/list-well-wishes-query.dto';
import { ModerateWellWishDto } from './dto/moderate-well-wish.dto';
import { SubmitWellWishDto } from './dto/submit-well-wish.dto';
import { UpdateCareFeedNoteDto } from './dto/update-care-feed-note.dto';
import { UpdateCareFeedSettingsDto } from './dto/update-care-feed-settings.dto';

function requestContext(request: Request, user?: AuthSessionUser | null) {
  return {
    userId: user?.id ?? null,
    userEmail: user?.email ?? null,
    userFullName: user?.fullName ?? null,
    ipAddress: resolveClientIp(request),
    userAgent: request.headers['user-agent'] ?? null,
  };
}

@ApiTags('care-feed')
@ApiBearerAuth('access-token')
@Controller('care-feed')
export class CareFeedController {
  constructor(private readonly careFeedService: CareFeedService) {}

  @UseGuards(AuthGuard('jwt'))
  @Get()
  getCareFeed(@CurrentUser() user: AuthSessionUser, @Query() query: ListCareFeedQueryDto, @Req() request: Request) {
    return this.careFeedService.getCareFeed(user, query, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Post()
  createNote(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateCareFeedNoteDto, @Req() request: Request) {
    return this.careFeedService.createNote(user, dto, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id')
  updateNote(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: UpdateCareFeedNoteDto,
    @Req() request: Request,
  ) {
    return this.careFeedService.updateNote(user, id, dto, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Delete(':id')
  deleteNote(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.careFeedService.deleteNote(user, id, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch(':id/pin')
  togglePin(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.careFeedService.togglePin(user, id, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('settings/:profileId')
  updateSettings(
    @CurrentUser() user: AuthSessionUser,
    @Param('profileId') profileId: string,
    @Body() dto: UpdateCareFeedSettingsDto,
    @Req() request: Request,
  ) {
    return this.careFeedService.updateSettings(user, profileId, dto, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Get('well-wishes')
  listWellWishes(@CurrentUser() user: AuthSessionUser, @Query() query: ListWellWishesQueryDto, @Req() request: Request) {
    return this.careFeedService.listWellWishes(user, query, requestContext(request, user));
  }

  @UseGuards(AuthGuard('jwt'))
  @Patch('well-wishes/:id')
  moderateWellWish(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Body() dto: ModerateWellWishDto,
    @Req() request: Request,
  ) {
    return this.careFeedService.moderateWellWish(user, id, dto, requestContext(request, user));
  }

  @Get('public/page/:slug')
  getPublicPage(@Param('slug') slug: string) {
    return this.careFeedService.getPublicCarePage(slug);
  }

  @Post('public/well-wishes')
  submitWellWish(@Body() dto: SubmitWellWishDto, @Req() request: Request) {
    return this.careFeedService.submitWellWish(dto, requestContext(request, null));
  }
}
