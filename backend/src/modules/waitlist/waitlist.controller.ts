import { Body, Controller, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateWaitlistEntryDto } from './dto/create-waitlist-entry.dto';
import { WaitlistService } from './waitlist.service';

@ApiTags('waitlist')
@Controller('waitlist')
export class WaitlistController {
  constructor(private readonly waitlistService: WaitlistService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Join the Welluna waitlist.' })
  @ApiResponse({ status: 201, description: 'Submission stored and confirmation email queued.' })
  @ApiResponse({ status: 400, description: 'Validation failed.' })
  @ApiResponse({ status: 429, description: 'Rate limit exceeded.' })
  join(@Body() dto: CreateWaitlistEntryDto, @Ip() remoteIp: string) {
    return this.waitlistService.join(dto, remoteIp);
  }
}
