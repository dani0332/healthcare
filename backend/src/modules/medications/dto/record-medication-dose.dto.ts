import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class RecordMedicationDoseDto {
  @IsDateString()
  takenAt!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
