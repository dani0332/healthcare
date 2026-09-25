import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class AdminMfaCodeDto {
  @ApiProperty({ example: '123456', description: 'A 6-digit TOTP code, or a XXXX-XXXX backup code.' })
  @IsString()
  @MinLength(6)
  @MaxLength(9)
  @Matches(/^([0-9]{6}|[A-Za-z0-9]{4}-[A-Za-z0-9]{4})$/, {
    message: 'Enter a 6-digit code or a backup code in the form XXXX-XXXX.',
  })
  code!: string;
}
