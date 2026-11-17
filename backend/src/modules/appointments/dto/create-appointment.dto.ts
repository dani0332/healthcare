import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsDateString,
  IsEnum,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { AppointmentStatus } from '../appointment-status.enum';

function normalizeAppointmentDate(value: unknown, obj: { appointmentTime?: string }) {
  if (typeof value !== 'string') {
    return value;
  }

  const trimmedDate = value.trim();
  if (!trimmedDate || trimmedDate.includes('T')) {
    return trimmedDate;
  }

  const trimmedTime = obj?.appointmentTime?.trim() || '09:00';
  return `${trimmedDate}T${trimmedTime}:00`;
}

/**
 * How an appointment repeats.
 *
 * Deliberately not an RRULE string. A free-text rule would have to be parsed and validated
 * before it could be trusted, and the three cadences people actually ask for here — daily,
 * weekly, monthly — are expressible without that.
 */
export class AppointmentRecurrenceDto {
  @ApiProperty({ enum: ['daily', 'weekly', 'monthly'] })
  @IsIn(['daily', 'weekly', 'monthly'])
  frequency!: 'daily' | 'weekly' | 'monthly';

  /** Every N of `frequency`. 2 with 'weekly' is fortnightly. */
  @ApiPropertyOptional({ minimum: 1, maximum: 52, default: 1 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(52)
  interval?: number;

  /** Total appointments including the first. Send this or `until`, never both. */
  @ApiPropertyOptional({ minimum: 2, maximum: 120 })
  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(120)
  count?: number;

  /** Inclusive end date. Send this or `count`, never both. */
  @ApiPropertyOptional({ example: '2027-03-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  until?: string;
}

export class CreateAppointmentDto {
  @ApiPropertyOptional({ enum: AppointmentStatus, default: AppointmentStatus.UPCOMING })
  @IsOptional()
  @IsEnum(AppointmentStatus)
  status?: AppointmentStatus;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  /**
   * Omit for a one-off appointment. Present, it creates a series whose first occurrence is
   * `appointmentDate`.
   */
  @ApiPropertyOptional({ type: AppointmentRecurrenceDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => AppointmentRecurrenceDto)
  recurrence?: AppointmentRecurrenceDto;

  @ApiProperty({ example: 'Cardiology follow-up' })
  @IsString()
  @MinLength(2)
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional({ example: 'Dr. Sarah Chen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  doctorName?: string;

  @ApiPropertyOptional({ example: 'Cardiology' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  specialty?: string;

  @ApiPropertyOptional({ format: 'uuid' })
  @IsOptional()
  @IsUUID()
  specialtyId?: string;

  @ApiPropertyOptional({ example: 'City Heart Center, Suite 200' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  location?: string;

  /**
   * A contact already linked to this care profile. Send `null` to clear it.
   *
   * Restricted to the profile's own contacts: attaching a contact from elsewhere would put
   * somebody's details in front of a care circle that was never given them.
   */
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  contactId?: string | null;

  /**
   * Who in the care circle is taking this appointment. Send `null` to unassign it.
   *
   * Must be an active member of this care profile's circle; the service checks that rather
   * than trusting the id, so an id copied from another family's circle is refused.
   */
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  assignedMemberId?: string | null;

  @ApiProperty({ example: '2026-06-10T09:30:00.000Z' })
  @Transform(({ value, obj }) => normalizeAppointmentDate(value, obj))
  @IsDateString()
  appointmentDate!: string;

  @ApiPropertyOptional({ example: '09:30' })
  @IsOptional()
  @IsString()
  @MaxLength(10)
  appointmentTime?: string;

  @ApiPropertyOptional({ example: 'Bring latest lab results and medication list.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
