import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Length } from 'class-validator';

export class VerifyLoginMfaDto {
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
