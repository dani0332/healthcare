import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class CatalogSearchQueryDto {
  @ApiPropertyOptional({ example: 'diab' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  q?: string;
}
