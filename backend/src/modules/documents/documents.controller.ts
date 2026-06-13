import {
  Body,
  Controller,
  Delete,
  Get,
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
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../cloudinary/types';
import { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import { UploadDocumentDto } from './dto/upload-document.dto';
import { DocumentsService } from './documents.service';

@ApiTags('documents')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('documents')
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get()
  listDocuments(
    @CurrentUser() user: AuthSessionUser,
    @Query() query: ListDocumentsQueryDto,
    @Req() request: Request,
  ) {
    return this.documentsService.listDocuments(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post('upload')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadDocument(
    @CurrentUser() user: AuthSessionUser,
    @Body() dto: UploadDocumentDto,
    @UploadedFile() file: BufferedUploadFile | undefined,
    @Req() request: Request,
  ) {
    return this.documentsService.uploadDocument(user.id, dto, file, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id/download-url')
  getDownloadUrl(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.documentsService.getDownloadUrl(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteDocument(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Req() request: Request,
  ) {
    return this.documentsService.deleteDocument(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      ipAddress: request.ip ?? null,
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
