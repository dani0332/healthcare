import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsDateString, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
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

export class CreateAppointmentDto {
  @ApiPropertyOptional({ enum: AppointmentStatus, default: AppointmentStatus.UPCOMING })
  @IsOptional()
  @IsEnum(AppointmentStatus)
  status?: AppointmentStatus;

  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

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
