import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { AuthSessionUser } from '../auth/auth.types';
import { AiService } from './ai.service';
import { AiChatDto } from './dto/chat.dto';

@ApiTags('ai')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard('jwt'))
@Controller('ai')
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  chat(@CurrentUser() user: AuthSessionUser, @Body() dto: AiChatDto) {
    return this.aiService.chat(user.id, dto);
  }
}
