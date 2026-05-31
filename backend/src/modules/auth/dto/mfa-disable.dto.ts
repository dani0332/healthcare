import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length, MaxLength, MinLength } from 'class-validator';

export class MfaDisableDto {
  @ApiProperty({ example: 'VeryStrongPass!123' })
  @IsString()
  @MinLength(12)
  @MaxLength(128)
  password!: string;

  @ApiPropertyOptional({ example: '123456' })
  @IsOptional()
  @IsString()
  @Length(6, 8)
  totpCode?: string;

  @ApiPropertyOptional({ example: 'ABCD-EFGH-IJKL-MNOP' })
  @IsOptional()
  @IsString()
  backupCode?: string;
}
