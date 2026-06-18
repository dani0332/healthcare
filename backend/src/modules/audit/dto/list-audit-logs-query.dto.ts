import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListAuditLogsQueryDto {
  @ApiPropertyOptional({ example: 200, minimum: 1, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({ example: 'create_appointment' })
  @IsOptional()
  @IsString()
  action?: string;

  @ApiPropertyOptional({ example: 'appointment' })
  @IsOptional()
  @IsString()
  resourceType?: string;
}
