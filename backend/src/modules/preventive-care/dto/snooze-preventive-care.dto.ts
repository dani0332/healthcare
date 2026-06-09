import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class SnoozePreventiveCareDto {
  @ApiProperty({ example: '2026-07-09' })
  @IsDateString()
  snoozedUntil!: string;
}
