import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, Matches } from 'class-validator';
import { BillStatus } from '../../shared/enums/domain.enums';

export class UpdateBillStatusDto {
  @ApiProperty({ enum: BillStatus, example: BillStatus.PAID })
  @IsEnum(BillStatus)
  status!: BillStatus;

  @ApiPropertyOptional({ example: '2026-06-15', nullable: true })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  paidDate?: string | null;
}
