import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminSessionUser } from '../admin-auth/admin-auth.types';
import {
  AddParticipantsDto,
  CreateGroupConversationDto,
  ListMessagesQueryDto,
  MessagingDirectoryQueryDto,
  RenameConversationDto,
  SendMessageDto,
  StartDirectConversationDto,
} from './dto/messaging.dto';
import { MessagingService } from './messaging.service';
import { MessagingIdentity } from './messaging.types';

/**
 * The admin console's side of messaging.
 *
 * Both guards on every route, as in `AdminAccessController`: the first authenticates against
 * `admin_users`, the second enforces the permission. An admin here is still only ever a
 * *participant* — these routes do not read threads the admin is not in. Support reaching
 * into someone else's conversation would be a different feature with a different warrant,
 * and nothing in this controller provides it.
 */
@ApiTags('admin-messages')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin/messages')
export class AdminMessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  private identity(admin: AdminSessionUser): MessagingIdentity {
    return { kind: 'admin', id: admin.id, name: admin.fullName, email: admin.email };
  }

  private context(request: Request) {
    return {
      ipAddress: resolveClientIp(request),
      userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    };
  }

  @Get('directory')
  @RequirePermissions('messages.read')
  listDirectory(@CurrentAdmin() admin: AdminSessionUser, @Query() query: MessagingDirectoryQueryDto) {
    return this.messagingService.listDirectory(this.identity(admin), query);
  }

  @Get('unread-count')
  @RequirePermissions('messages.read')
  getUnreadCount(@CurrentAdmin() admin: AdminSessionUser) {
    return this.messagingService.getUnreadTotal(this.identity(admin));
  }

  @Get()
  @RequirePermissions('messages.read')
  listConversations(@CurrentAdmin() admin: AdminSessionUser) {
    return this.messagingService.listConversations(this.identity(admin));
  }

  @Post('direct')
  @RequirePermissions('messages.write')
  startDirect(
    @CurrentAdmin() admin: AdminSessionUser,
    @Body() dto: StartDirectConversationDto,
    @Req() request: Request,
  ) {
    return this.messagingService.startDirectConversation(this.identity(admin), dto, this.context(request));
  }

  @Post('group')
  @RequirePermissions('messages.write')
  createGroup(
    @CurrentAdmin() admin: AdminSessionUser,
    @Body() dto: CreateGroupConversationDto,
    @Req() request: Request,
  ) {
    return this.messagingService.createGroupConversation(this.identity(admin), dto, this.context(request));
  }

  @Get(':id/messages')
  @RequirePermissions('messages.read')
  listMessages(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.messagingService.listMessages(this.identity(admin), id, query);
  }

  @Post(':id/messages')
  @RequirePermissions('messages.write')
  sendMessage(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SendMessageDto,
    @Req() request: Request,
  ) {
    return this.messagingService.sendMessage(this.identity(admin), id, dto, this.context(request));
  }

  @Post(':id/read')
  @RequirePermissions('messages.read')
  markRead(@CurrentAdmin() admin: AdminSessionUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.messagingService.markRead(this.identity(admin), id);
  }

  @Patch(':id')
  @RequirePermissions('messages.write')
  rename(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RenameConversationDto,
    @Req() request: Request,
  ) {
    return this.messagingService.renameConversation(this.identity(admin), id, dto, this.context(request));
  }

  @Post(':id/participants')
  @RequirePermissions('messages.write')
  addParticipants(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddParticipantsDto,
    @Req() request: Request,
  ) {
    return this.messagingService.addParticipants(this.identity(admin), id, dto, this.context(request));
  }

  @Delete(':id/participants/:participantId')
  @RequirePermissions('messages.write')
  removeParticipant(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('participantId', new ParseUUIDPipe()) participantId: string,
    @Req() request: Request,
  ) {
    return this.messagingService.removeParticipant(this.identity(admin), id, participantId, this.context(request));
  }

  @Delete(':id/messages/:messageId')
  @RequirePermissions('messages.write')
  deleteMessage(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('messageId', new ParseUUIDPipe()) messageId: string,
    @Req() request: Request,
  ) {
    return this.messagingService.deleteMessage(this.identity(admin), id, messageId, this.context(request));
  }
}
