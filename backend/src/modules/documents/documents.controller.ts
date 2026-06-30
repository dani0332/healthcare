import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../storage/types';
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

  @Get(':id/download')
  async downloadDocument(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @Query('disposition') disposition: 'inline' | 'attachment' | undefined,
    @Res() response: Response,
  ) {
    const file = await this.documentsService.getDownloadFile(user.id, id);
    const contentDisposition = disposition === 'attachment' ? 'attachment' : 'inline';

    response.setHeader('Content-Type', file.contentType);
    response.setHeader('Content-Length', file.contentLength);
    response.setHeader('Content-Disposition', `${contentDisposition}; filename="${file.filename.replace(/"/g, '')}"`);
    response.send(file.buffer);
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
