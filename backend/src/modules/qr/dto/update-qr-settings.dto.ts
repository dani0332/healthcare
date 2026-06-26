import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsOptional, IsString, MaxLength, ValidateNested } from 'class-validator';

export class QrEmergencyContactDto {
  @ApiPropertyOptional({ example: 'Jane Smith' })
  @IsString()
  @MaxLength(200)
  name!: string;

  @ApiPropertyOptional({ example: '+1 (555) 123-4567' })
  @IsString()
  @MaxLength(50)
  phone!: string;

  @ApiPropertyOptional({ example: 'Daughter' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  relationship?: string;
}

export class UpdateQrSettingsDto {
  @ApiPropertyOptional({ example: 'St. Mary Medical Center' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  preferredHospitalName?: string;

  @ApiPropertyOptional({ example: '1200 Health Ave, Seattle, WA' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  preferredHospitalLocation?: string;

  @ApiPropertyOptional({ example: 'English' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  language?: string;

  @ApiPropertyOptional({ type: [QrEmergencyContactDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QrEmergencyContactDto)
  emergencyContacts?: QrEmergencyContactDto[];
}
