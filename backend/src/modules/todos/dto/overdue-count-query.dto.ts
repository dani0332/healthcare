import { IsOptional, IsUUID } from 'class-validator';

export class OverdueCountQueryDto {
  @IsOptional()
  @IsUUID()
  profileId?: string;
}
