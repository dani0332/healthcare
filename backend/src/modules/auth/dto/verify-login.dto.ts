import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class VerifyLoginDto {
  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 8)
  code!: string;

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
