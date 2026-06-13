import { IsDateString, IsOptional } from 'class-validator';

export class TodayDoseQueryDto {
  @IsOptional()
  @IsDateString()
  date?: string;
}
