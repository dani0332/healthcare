import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * `PATCH /:id/doses/:doseId/skip` — decline a scheduled dose.
 *
 * Skipping is a first-class outcome, not a missing dose: a caregiver declining on doctor's
 * orders is recording a decision, and it must not read the same as forgetting.
 *
 * `skipReason` stays free text — a served catalog was considered and deferred (§4).
 */
export class SkipDoseDto {
  @ApiPropertyOptional({ example: 'Doctor said to hold today' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  skipReason?: string;
}
