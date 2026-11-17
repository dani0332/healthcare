import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, IsUUID, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { ContactCategory, ContactType } from '../../shared/enums/domain.enums';

export class CreateContactDto {
  @ApiPropertyOptional({ format: 'uuid', nullable: true })
  @IsOptional()
  @IsUUID()
  profileId?: string | null;

  @ApiProperty({ enum: ContactCategory, example: ContactCategory.MEDICAL })
  @IsEnum(ContactCategory)
  category!: ContactCategory;

  /**
   * A person or a business. Defaults to a person, so existing clients are unaffected.
   */
  @ApiPropertyOptional({ enum: ContactType, default: ContactType.INDIVIDUAL })
  @IsOptional()
  @IsEnum(ContactType)
  contactType?: ContactType;

  /**
   * Required for a person, absent for a business.
   *
   * `ValidateIf` rather than a plain `@IsString()`: a business has no first name, and
   * requiring one is what forced people to invent one for a company.
   */
  @ApiPropertyOptional({ example: 'Sarah' })
  @ValidateIf((object: CreateContactDto) => (object.contactType ?? ContactType.INDIVIDUAL) === ContactType.INDIVIDUAL)
  @IsString()
  @MinLength(1, { message: 'Enter a first name.' })
  @MaxLength(120)
  firstName?: string;

  @ApiPropertyOptional({ example: 'Chen' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  lastName?: string;

  /**
   * The business name for an organization contact, or where a person works.
   *
   * One column for both. A separate "business name" field would be a second place to record
   * who somebody works for, and the two would disagree.
   */
  @ApiPropertyOptional({ example: 'Memorial Hospital' })
  @ValidateIf((object: CreateContactDto) => object.contactType === ContactType.ORGANIZATION)
  @IsString()
  @MinLength(1, { message: 'Enter the business or organization name.' })
  @MaxLength(200)
  organization?: string;

  @ApiPropertyOptional({ example: 'Cardiologist' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string;

  @ApiPropertyOptional({ example: 'sarah.chen@example.com' })
  @Transform(({ value }) => (typeof value === 'string' && value.trim() === '' ? undefined : value))
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;

  @ApiPropertyOptional({ example: '(555) 123-4567' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phone?: string;

  @ApiPropertyOptional({ example: '(555) 111-2222' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  phoneAlt?: string;

  @ApiPropertyOptional({ example: '123 Main St' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string;

  @ApiPropertyOptional({ example: 'New York' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  city?: string;

  @ApiPropertyOptional({ example: 'NY' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  state?: string;

  @ApiPropertyOptional({ example: '10001' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  zip?: string;

  @ApiPropertyOptional({ example: 'Best morning availability for callbacks.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isFavorite?: boolean;
}
