import { Controller, Get } from '@nestjs/common';
import { ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { HealthService } from './health.service';

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  @ApiOperation({ summary: 'Check backend health status' })
  @ApiOkResponse({
    description: 'Backend health check payload.',
    schema: {
      example: {
        status: 'ok',
        timestamp: '2026-06-14T10:00:00.000Z',
      },
    },
  })
  check() {
    return this.healthService.check();
  }
}
