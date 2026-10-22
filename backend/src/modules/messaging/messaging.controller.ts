import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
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
 * Messaging for signed-in app users: caregivers and the people they care for.
 *
 * The admin side of the same feature lives in `AdminMessagingController`, on the admin
 * strategy and behind admin permissions. Two controllers rather than one with a branch,
 * because the guards differ and a single route protected by either guard is a route whose
 * weaker guard decides.
 */
@ApiTags('messages')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('messages')
export class MessagingController {
  constructor(private readonly messagingService: MessagingService) {}

  private identity(user: AuthSessionUser): MessagingIdentity {
    return { kind: 'user', id: user.id, name: user.fullName ?? user.email, email: user.email };
  }

  private context(request: Request) {
    return {
      ipAddress: resolveClientIp(request),
      userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    };
  }

  @Get('directory')
  listDirectory(@CurrentUser() user: AuthSessionUser, @Query() query: MessagingDirectoryQueryDto) {
    return this.messagingService.listDirectory(this.identity(user), query);
  }

  @Get('unread-count')
  getUnreadCount(@CurrentUser() user: AuthSessionUser) {
    return this.messagingService.getUnreadTotal(this.identity(user));
  }

  @Get()
  listConversations(@CurrentUser() user: AuthSessionUser) {
    return this.messagingService.listConversations(this.identity(user));
  }

  @Post('direct')
  startDirect(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: StartDirectConversationDto,
    @Req() request: Request,
  ) {
    return this.messagingService.startDirectConversation(this.identity(user), dto, this.context(request));
  }

  @Post('group')
  createGroup(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: CreateGroupConversationDto,
    @Req() request: Request,
  ) {
    return this.messagingService.createGroupConversation(this.identity(user), dto, this.context(request));
  }

  @Get(':id/messages')
  listMessages(
    @CurrentUser() user: AuthSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: ListMessagesQueryDto,
  ) {
    return this.messagingService.listMessages(this.identity(user), id, query);
  }

  @Post(':id/messages')
  sendMessage(
    @CurrentUser() user: AuthSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: SendMessageDto,
    @Req() request: Request,
  ) {
    return this.messagingService.sendMessage(this.identity(user), id, dto, this.context(request));
  }

  @Post(':id/read')
  markRead(@CurrentUser() user: AuthSessionUser, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.messagingService.markRead(this.identity(user), id);
  }

  @Patch(':id')
  rename(
    @CurrentUser() user: AuthSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RenameConversationDto,
    @Req() request: Request,
  ) {
    return this.messagingService.renameConversation(this.identity(user), id, dto, this.context(request));
  }

  @Post(':id/participants')
  addParticipants(
    @CurrentUser() user: AuthSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: AddParticipantsDto,
    @Req() request: Request,
  ) {
    return this.messagingService.addParticipants(this.identity(user), id, dto, this.context(request));
  }

  @Delete(':id/participants/:participantId')
  removeParticipant(
    @CurrentUser() user: AuthSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('participantId', new ParseUUIDPipe()) participantId: string,
    @Req() request: Request,
  ) {
    return this.messagingService.removeParticipant(this.identity(user), id, participantId, this.context(request));
  }

  @Delete(':id/messages/:messageId')
  deleteMessage(
    @CurrentUser() user: AuthSessionUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Param('messageId', new ParseUUIDPipe()) messageId: string,
    @Req() request: Request,
  ) {
    return this.messagingService.deleteMessage(this.identity(user), id, messageId, this.context(request));
  }
}
