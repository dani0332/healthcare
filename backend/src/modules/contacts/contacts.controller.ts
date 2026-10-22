import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { ListContactsQueryDto } from './dto/list-contacts-query.dto';
import { SetContactFavoriteDto } from './dto/set-contact-favorite.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@ApiTags('contacts')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('contacts')
export class ContactsController {
  constructor(private readonly contactsService: ContactsService) {}

  @Get()
  listContacts(@CurrentUser() user: AuthSessionUser, @Query() query: ListContactsQueryDto, @Req() request: Request) {
    return this.contactsService.listContacts(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createContact(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateContactDto, @Req() request: Request) {
    return this.contactsService.createContact(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id')
  getContact(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.contactsService.getContact(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateContact(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: UpdateContactDto, @Req() request: Request) {
    return this.contactsService.updateContact(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id/favorite')
  setFavorite(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: SetContactFavoriteDto, @Req() request: Request) {
    return this.contactsService.setFavorite(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteContact(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.contactsService.deleteContact(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
