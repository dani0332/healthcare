import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * Correcting a log entry after the fact.
 *
 * Distinct from `CompleteDoseDto` and `SkipDoseDto` on purpose. Those two *claim* a slot
 * nobody has actioned yet and refuse with a 409 when somebody already has — which is what
 * keeps two caregivers tapping at once from writing the dose twice. This one deliberately
 * writes over whatever is there, because that is what correcting a record means: a dose
 * logged as missed that the family later remembers giving, a time typed wrongly, a note
 * added the next morning.
 *
 * The state is named rather than inferred. An earlier sketch took `takenAt: null` to mean
 * "make it missed", which gave the same request two readings — clear the time, or leave it
 * alone — and no way to tell them apart.
 */
export class EditDoseLogDto {
  @ApiProperty({ enum: ['taken', 'missed', 'skipped'], description: 'What the entry should say.' })
  @IsIn(['taken', 'missed', 'skipped'])
  status!: 'taken' | 'missed' | 'skipped';

  /** Ignored unless `status` is `taken`. Defaults to now. */
  @ApiPropertyOptional({ example: '2026-11-12T09:05:00-05:00' })
  @IsOptional()
  @IsISO8601({ strict: true })
  takenAt?: string;

  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  /** Ignored unless `status` is `skipped`. */
  @ApiPropertyOptional({ maxLength: 500 })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  skipReason?: string;
}
