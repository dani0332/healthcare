import { Body, Controller, Delete, Get, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { ApiPropertyOptional, ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { NotificationReadsService } from './notification-reads.service';

export class MarkNotificationsReadDto {
  @ApiProperty({ example: ['appointment-9f2c', 'todo-14bb'] })
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  keys!: string[];

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  profileId?: string;
}

@ApiTags('notifications')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('notifications/reads')
export class NotificationReadsController {
  constructor(private readonly readsService: NotificationReadsService) {}

  @Get()
  list(@CurrentUser() user: AuthSessionUser, @Query('profileId') profileId?: string) {
    return this.readsService.listReadKeys(user.id, profileId);
  }

  @Post()
  markRead(@CurrentUser() user: AuthSessionUser, @Body() dto: MarkNotificationsReadDto) {
    return this.readsService.markRead(user.id, dto.keys, dto.profileId);
  }

  @Delete()
  clear(@CurrentUser() user: AuthSessionUser, @Query('profileId') profileId: string) {
    return this.readsService.clearForProfile(user.id, profileId);
  }
}
