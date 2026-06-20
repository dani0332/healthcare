import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class SearchMedicationsDto {
  @ApiProperty({ example: 'lisin' })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  @Matches(/^[\p{L}\p{N}\s'\-/]+$/u, { message: 'Medication search contains unsupported characters.' })
  q!: string;
}
