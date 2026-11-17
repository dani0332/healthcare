import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  Validate,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';

/**
 * A timezone the platform can actually resolve.
 *
 * The field was a free string, so "EST5EDT", "GMT+5" or a typo saved cleanly and only showed
 * up later: changing this regenerates every future medication dose, and a zone Intl cannot
 * resolve throws there rather than here. Asking Intl is the same check the scheduler will
 * make, so what passes validation is what will work.
 */
@ValidatorConstraint({ name: 'ianaTimezone', async: false })
class IanaTimezoneConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string' || !value.trim()) return false;

    try {
      new Intl.DateTimeFormat('en-US', { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }

  defaultMessage() {
    return 'Choose a valid timezone name, for example "America/New_York".';
  }
}

export class UpdateMeDto {
  @ApiPropertyOptional({ example: 'Alex Morgan' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName?: string;

  /**
   * IANA timezone name — `Asia/Karachi`, not `+05:00`. Changing it regenerates every
   * future medication dose at the new wall-clock times; past doses are untouched.
   */
  @ApiPropertyOptional({ example: 'Asia/Karachi' })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Validate(IanaTimezoneConstraint)
  timezone?: string;
}
