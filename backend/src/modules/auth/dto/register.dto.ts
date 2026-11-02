import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { NotDisposableEmail } from '../../../common/validators/not-disposable-email';

export class RegisterDto {
  @ApiProperty({ example: 'caregiver@example.com' })
  @IsEmail()
  @NotDisposableEmail()
  email!: string;

  @ApiProperty({ example: 'VeryStrongPass!123' })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  @Matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/, {
    message: 'Password must contain uppercase, lowercase, number, and symbol.',
  })
  password!: string;

  @ApiProperty({ example: 'Alex Morgan' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  fullName!: string;

  @ApiPropertyOptional({ description: 'Cloudflare Turnstile token from the sign-in form.' })
  @IsOptional()
  @IsString()
  turnstileToken?: string;
}
