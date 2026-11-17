import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UploadedFile, UseGuards, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { BufferedUploadFile } from '../storage/types';
import { BillsService } from './bills.service';
import { CreateBillDto } from './dto/create-bill.dto';
import { ListBillsQueryDto } from './dto/list-bills-query.dto';
import { UpdateBillStatusDto } from './dto/update-bill-status.dto';
import { UpdateBillDto } from './dto/update-bill.dto';

@ApiTags('bills')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('bills')
export class BillsController {
  constructor(private readonly billsService: BillsService) {}

  @Get()
  listBills(@CurrentUser() user: AuthSessionUser, @Query() query: ListBillsQueryDto, @Req() request: Request) {
    return this.billsService.listBills(user.id, query, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post()
  createBill(@CurrentUser() user: AuthSessionUser, @Body() dto: CreateBillDto, @Req() request: Request) {
    return this.billsService.createBill(user.id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Get(':id')
  getBill(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.billsService.getBill(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id')
  updateBill(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: UpdateBillDto, @Req() request: Request) {
    return this.billsService.updateBill(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Patch(':id/status')
  updateBillStatus(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Body() dto: UpdateBillStatusDto, @Req() request: Request) {
    return this.billsService.updateBillStatus(user.id, id, dto, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Post(':id/receipt')
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 10 * 1024 * 1024 } }))
  uploadReceipt(
    @CurrentUser() user: AuthSessionUser,
    @Param('id') id: string,
    @UploadedFile() file: BufferedUploadFile | undefined,
    @Req() request: Request,
  ) {
    return this.billsService.uploadReceipt(user.id, id, file, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }

  @Delete(':id')
  deleteBill(@CurrentUser() user: AuthSessionUser, @Param('id') id: string, @Req() request: Request) {
    return this.billsService.deleteBill(user.id, id, {
      userId: user.id,
      userEmail: user.email,
      userFullName: user.fullName,
      ipAddress: resolveClientIp(request),
      userAgent: request.headers['user-agent'] ?? null,
    });
  }
}
