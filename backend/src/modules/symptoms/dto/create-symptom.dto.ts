import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsNotEmpty, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';

export class CreateSymptomDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ maxLength: 300 })
  @IsNotEmpty()
  @IsString()
  @MaxLength(300)
  symptom!: string;

  @ApiProperty({ minimum: 1, maximum: 10, example: 5 })
  @IsInt()
  @Min(1)
  @Max(10)
  severity!: number;

  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  duration?: string;

  @ApiPropertyOptional({ maxLength: 5000 })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiProperty({ example: '2026-06-10T11:30:00.000Z' })
  @IsDateString()
  occurredAt!: string;
}
