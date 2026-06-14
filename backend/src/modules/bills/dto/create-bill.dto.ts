import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength } from 'class-validator';
import { BillCategory, BillRecurrence } from '../../shared/enums/domain.enums';

export class CreateBillDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ example: 'Medicare Part B' })
  @IsString()
  @MinLength(1)
  @MaxLength(300)
  name!: string;

  @ApiProperty({ enum: BillCategory, example: BillCategory.INSURANCE })
  @IsEnum(BillCategory)
  category!: BillCategory;

  @ApiPropertyOptional({ example: '125.50' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  amount?: string;

  @ApiProperty({ example: '2026-06-15' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  dueDate!: string;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  isRecurring?: boolean;

  @ApiPropertyOptional({ enum: BillRecurrence, nullable: true })
  @IsOptional()
  @IsEnum(BillRecurrence)
  recurrence?: BillRecurrence | null;

  @ApiPropertyOptional({ example: 'Auto-pay hits on the fifteenth.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  notes?: string;
}
