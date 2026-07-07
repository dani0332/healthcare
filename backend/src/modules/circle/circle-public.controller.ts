import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { CircleService } from './circle.service';

@ApiTags('circle')
@Controller('circle/invites')
export class CirclePublicController {
  constructor(private readonly circleService: CircleService) {}

  @Get(':token')
  previewInvite(@Param('token') token: string) {
    return this.circleService.previewInvite(token);
  }
}
