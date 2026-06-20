import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class SearchSpecialtiesDto {
  @ApiPropertyOptional({ example: 'card' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  @Matches(/^[\p{L}\p{N}\s&'\-/]*$/u, { message: 'Specialty search contains unsupported characters.' })
  q?: string;
}
