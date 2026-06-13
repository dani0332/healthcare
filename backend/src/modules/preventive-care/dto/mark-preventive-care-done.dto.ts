import { ApiProperty } from '@nestjs/swagger';
import { IsDateString } from 'class-validator';

export class MarkPreventiveCareDoneDto {
  @ApiProperty({ example: '2026-06-09' })
  @IsDateString()
  completedDate!: string;
}
