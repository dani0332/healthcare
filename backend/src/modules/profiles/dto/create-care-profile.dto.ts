import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { BloodType, CareProfileGender, CareProfileRelationship, CareSituation } from '../../shared/enums/domain.enums';

export class CareProfileEmergencyContactDto {
  @ApiPropertyOptional({ example: 'Mark Smith' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  name?: string;

  @ApiPropertyOptional({ example: '(555) 222-4444' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @ApiPropertyOptional({ example: 'Son' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  relationship?: string;
}

export class CreateCareProfileDto {
  @ApiProperty({ example: 'Alex Morgan' })
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  fullName!: string;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @Type(() => Boolean)
  @IsBoolean()
  isSelf?: boolean;

  @ApiPropertyOptional({ enum: CareProfileRelationship, example: CareProfileRelationship.OTHER })
  @IsOptional()
  @IsEnum(CareProfileRelationship)
  relationship?: CareProfileRelationship;

  @ApiPropertyOptional({ enum: CareProfileGender, example: CareProfileGender.PREFER_NOT_TO_SAY })
  @IsOptional()
  @IsEnum(CareProfileGender)
  gender?: CareProfileGender;

  @ApiPropertyOptional({ example: '1988-03-14' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Date of birth must be in YYYY-MM-DD format.' })
  dateOfBirth?: string;

  @ApiPropertyOptional({ enum: BloodType, example: BloodType.UNKNOWN })
  @IsOptional()
  @IsEnum(BloodType)
  bloodType?: BloodType;

  @ApiPropertyOptional({ example: ['Type 2 diabetes', 'Hypertension'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  medicalConditions?: string[];

  @ApiPropertyOptional({ example: ['Penicillin'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  allergies?: string[];

  @ApiPropertyOptional({ example: 'Uses a walker and prefers morning appointments.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ example: '90210' })
  @IsOptional()
  @Matches(/^\d{5}$/, { message: 'ZIP code must be a valid 5-digit code.' })
  zipCode?: string;

  @ApiPropertyOptional({ enum: CareSituation, example: CareSituation.FAMILY })
  @IsOptional()
  @IsEnum(CareSituation)
  careSituation?: CareSituation;

  @ApiPropertyOptional({ example: 'Jane Smith' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  emergencyContactName?: string;

  @ApiPropertyOptional({ example: '(555) 123-4567' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  emergencyContactPhone?: string;

  @ApiPropertyOptional({ example: 'Daughter' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  emergencyContactRelationship?: string;

  @ApiPropertyOptional({ example: 'Northside Medical Center' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  preferredHospitalName?: string;

  @ApiPropertyOptional({ example: '123 Main St, Austin, TX' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  preferredHospitalLocation?: string;

  @ApiPropertyOptional({ example: 'English' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  preferredLanguage?: string;

  @ApiPropertyOptional({ type: [CareProfileEmergencyContactDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CareProfileEmergencyContactDto)
  additionalEmergencyContacts?: CareProfileEmergencyContactDto[];

  @ApiPropertyOptional({ example: 'Dr. Sarah Chen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  primaryCareDoctor?: string;

  @ApiPropertyOptional({ example: '(555) 987-6543' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  primaryCareDoctorPhone?: string;

  @ApiPropertyOptional({ example: 'Blue Cross Blue Shield' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  insuranceProvider?: string;

  @ApiPropertyOptional({ example: 'ABC123456789' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  insurancePolicyNumber?: string;

  @ApiPropertyOptional({ example: 'DNR on file, prefers no opioids.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  pinnedNotes?: string;
}
