import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class RefreshSessionDto {
  @ApiPropertyOptional({ description: 'Optional refresh token for Swagger testing when cookies are unavailable.' })
  @IsOptional()
  @IsString()
  refreshToken?: string;
}
