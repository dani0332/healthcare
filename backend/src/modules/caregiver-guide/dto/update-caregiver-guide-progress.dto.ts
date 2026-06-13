import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsString } from 'class-validator';

export class UpdateCaregiverGuideProgressDto {
  @ApiProperty({ example: ['poa', 'medical_records'] })
  @IsArray()
  @IsString({ each: true })
  completedItems!: string[];
}
