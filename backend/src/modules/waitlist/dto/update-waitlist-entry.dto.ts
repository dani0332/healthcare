import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { WAITLIST_STATUSES, WaitlistStatus } from '../entities/waitlist-entry.entity';

export class UpdateWaitlistEntryDto {
  @ApiPropertyOptional({ enum: WAITLIST_STATUSES })
  @IsOptional()
  @IsIn([...WAITLIST_STATUSES])
  status?: WaitlistStatus;

  @ApiPropertyOptional({ description: 'Internal note. Never shown to the person who signed up.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}
