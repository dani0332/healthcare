import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsBoolean,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  ValidateIf,
  ValidationArguments,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  Validate,
} from 'class-validator';

/**
 * Exactly one of `medicationDoseId` or `isAdhoc: true`.
 *
 * Both means the caller is asking to update a slot *and* insert a new row; neither means
 * they have not said which. Either way the server would have to guess, and guessing which
 * dose a caregiver meant is the thing this endpoint exists to stop doing.
 */
@ValidatorConstraint({ name: 'doseTargetExclusive', async: false })
class DoseTargetExclusiveConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments) {
    const dto = args.object as RecordMedicationDoseDto;
    return Boolean(dto.medicationDoseId) !== Boolean(dto.isAdhoc);
  }

  defaultMessage() {
    return 'Send either medicationDoseId (to action a scheduled dose) or isAdhoc: true (to log an unscheduled one), not both.';
  }
}

/**
 * A skipped dose was never taken.
 *
 * Also enforced by a CHECK constraint on the table — the DTO gives a readable message, the
 * constraint guarantees no path can write the combination.
 */
@ValidatorConstraint({ name: 'skippedHasNoTakenAt', async: false })
class SkippedHasNoTakenAtConstraint implements ValidatorConstraintInterface {
  validate(_value: unknown, args: ValidationArguments) {
    const dto = args.object as RecordMedicationDoseDto;
    return !(dto.skipped === true && Boolean(dto.takenAt));
  }

  defaultMessage() {
    return 'A skipped dose cannot have a takenAt.';
  }
}

export class RecordMedicationDoseDto {
  /**
   * The scheduled slot being actioned. Required unless `isAdhoc` is true.
   *
   * The server validates it rather than trusting it — a client's view of the schedule goes
   * stale, and the id may belong to another medication, be already actioned, or be an
   * ad-hoc row that is not a slot at all.
   */
  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  medicationDoseId?: string;

  /**
   * True when there is no slot to action: an `As needed` medication, which generates none,
   * or an extra dose beyond the day's schedule.
   *
   * A statement of intent, not a stored column — `scheduled_at IS NULL` remains the marker.
   * A client cannot use it to mark an existing scheduled dose as ad-hoc, or to create a slot.
   */
  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  isAdhoc?: boolean;

  /** When the dose was taken. Omitted when skipping. */
  @ApiPropertyOptional({ example: '2026-08-25T09:04:00+05:00' })
  @ValidateIf((dto: RecordMedicationDoseDto) => !dto.skipped)
  @IsISO8601({ strict: true })
  takenAt?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  skipped?: boolean;

  @ApiPropertyOptional({ example: 'Doctor said to hold today' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  skipReason?: string;

  @ApiPropertyOptional({ example: 'Taken with breakfast' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;

  @Validate(DoseTargetExclusiveConstraint)
  private readonly doseTarget?: never;

  @Validate(SkippedHasNoTakenAtConstraint)
  private readonly skipState?: never;
}
