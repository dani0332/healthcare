import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsIn, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { UserPlan } from '../../users/entities/user.enums';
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

  /**
   * The plan chosen on the pricing page, which starts a 14-day trial on registration.
   *
   * Optional on the wire so an existing client is not broken, but without it the account has
   * no subscription and is gated — there is no free tier for it to fall back to.
   */
  @ApiPropertyOptional({ enum: UserPlan })
  @IsOptional()
  @IsEnum(UserPlan)
  plan?: UserPlan;

  @ApiPropertyOptional({ enum: ['monthly', 'annual'], default: 'annual' })
  @IsOptional()
  @IsIn(['monthly', 'annual'])
  billingPeriod?: 'monthly' | 'annual';

  @ApiPropertyOptional({ description: 'Cloudflare Turnstile token from the sign-in form.' })
  @IsOptional()
  @IsString()
  turnstileToken?: string;

  /**
   * The care circle invitation this sign-up came from, when it came from one.
   *
   * Present, it locks the new account to the invited address: the server refuses to open an
   * account for any other email, so a forwarded link cannot be used to register.
   */
  @ApiPropertyOptional({ description: 'Care circle invite token, when signing up from an invitation.' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  inviteToken?: string;
}
