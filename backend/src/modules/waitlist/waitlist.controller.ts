import { Body, Controller, Post, Req } from '@nestjs/common';
import { CreateWaitlistDto } from './dto';
import { WaitlistService } from './waitlist.service';
@Controller('waitlist')
export class WaitlistController { constructor(private readonly service: WaitlistService) {} @Post() create(@Body() dto: CreateWaitlistDto, @Req() req: any) { return this.service.create(dto, req.ip); } }
