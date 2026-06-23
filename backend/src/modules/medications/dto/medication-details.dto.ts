import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class MedicationDetailsDto {
  @ApiProperty({ example: 'Lisinopril' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  @Matches(/^[\p{L}\p{N}\s'(),.\-/]+$/u, { message: 'Medication name contains unsupported characters.' })
  name!: string;
}
