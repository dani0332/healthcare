import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { AuditService } from './audit.service';
import { ListAuditLogsQueryDto } from './dto/list-audit-logs-query.dto';

@ApiTags('audit')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('audit-log')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  listCurrentUserLogs(@CurrentUser() user: AuthSessionUser, @Query() query: ListAuditLogsQueryDto) {
    return this.auditService.listCurrentUserLogs(user.id, query);
  }
}
