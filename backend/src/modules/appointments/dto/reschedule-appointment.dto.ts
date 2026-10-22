import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsISO8601, IsOptional, IsString, MaxLength } from 'class-validator';

export class RescheduleAppointmentDto {
  @ApiProperty({ example: '2026-11-04T14:30:00.000Z', description: 'The new date and time, in ISO 8601.' })
  @IsISO8601({ strict: true }, { message: 'Provide the new appointment date and time.' })
  appointmentDate!: string;

  @ApiPropertyOptional({ description: 'Why it moved. Appended to the appointment notes and recorded in the audit trail.' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
