import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListPreventiveCareAlertsQueryDto {
  @ApiPropertyOptional({ minimum: 1, maximum: 365, default: 60 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  windowDays?: number;
}
