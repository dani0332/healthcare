import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateSupportRequestDto {
  /**
   * Cloudflare Turnstile token, required on the public form.
   *
   * Ignored on the signed-in form, which is already behind a session. The guard decides
   * which routes demand it; this only has to survive validation to reach the guard.
   */
  @ApiPropertyOptional({ description: 'Cloudflare Turnstile token from the public contact form.' })
  @IsOptional()
  @IsString()
  turnstileToken?: string;

  @ApiProperty({ example: 'Alex Morgan' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name!: string;

  /**
   * Where support should reply.
   *
   * Taken from the form rather than the session on purpose: someone may want an answer at a
   * different address from the one they sign in with. The session's address still goes in
   * the body of the email, so the two are never confused for each other.
   */
  @ApiProperty({ example: 'alex@example.com' })
  @IsEmail()
  email!: string;

  @ApiPropertyOptional({ example: 'Technical support' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  topic?: string;

  @ApiProperty({ example: 'The medication reminder did not arrive this morning.' })
  @IsString()
  @MinLength(10, { message: 'Please tell us a little more so we can help.' })
  @MaxLength(5000)
  message!: string;
}
