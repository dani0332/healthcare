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
  Validate,
  ValidateNested,
  ValidatorConstraint,
  ValidatorConstraintInterface,
} from 'class-validator';
import { BloodType, CareProfileGender, CareProfileRelationship, CareSituation } from '../../shared/enums/domain.enums';

/**
 * A date of birth that could belong to a living person.
 *
 * The format check alone let `2027-07-06` through, because it is a well-formed date — just
 * not one anybody has been born on yet. A future date is almost always a typo in the year,
 * and it quietly corrupts every age calculation that follows, including the preventive-care
 * screenings that are seeded from it.
 *
 * Compared in UTC against the calendar date, so somebody born today is accepted wherever
 * they are rather than being rejected by a few hours of timezone offset.
 */
@ValidatorConstraint({ name: 'plausibleDateOfBirth', async: false })
class PlausibleDateOfBirthConstraint implements ValidatorConstraintInterface {
  validate(value: unknown) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return true;

    const parsed = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return false;

    // Rejects 2026-02-31, which Date would otherwise roll forward into March.
    if (parsed.toISOString().slice(0, 10) !== value) return false;

    const now = new Date();
    const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
    if (parsed.getTime() > todayUtc) return false;

    return parsed.getUTCFullYear() >= 1900;
  }

  defaultMessage() {
    return 'Enter a date of birth in the past, from 1900 onwards.';
  }
}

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

  /**
   * Whether this contact appears on the LunaTag. Absent means yes: a contact added to a
   * profile is an emergency contact, and hiding one is the deliberate act.
   */
  @ApiPropertyOptional({ example: true, default: true })
  @IsOptional()
  @IsBoolean()
  showOnTag?: boolean;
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
  @Validate(PlausibleDateOfBirthConstraint)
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
