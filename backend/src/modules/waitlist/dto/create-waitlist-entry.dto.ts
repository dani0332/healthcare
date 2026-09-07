import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { Equals, IsBoolean, IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateWaitlistEntryDto {
  @ApiProperty({ example: 'Ava' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  firstName!: string;

  @ApiProperty({ example: 'Nguyen' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  lastName!: string;

  @ApiProperty({ example: 'ava@example.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(255)
  email!: string;

  @ApiProperty({ example: true, description: 'Agreement to receive product updates.' })
  @IsBoolean()
  @Equals(true, { message: 'Consent is required.' })
  consent!: boolean;

  @ApiProperty({ description: 'Cloudflare Turnstile token issued by the widget.' })
  @IsString()
  @IsNotEmpty()
  turnstileToken!: string;
}