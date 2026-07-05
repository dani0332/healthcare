import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsEnum, IsOptional, IsString, IsUUID, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';
import { TodoPriority, TodoStatus } from '../../shared/enums/domain.enums';

export class CreateTodoDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  profileId!: string;

  @ApiProperty({ example: 'Schedule cardiology appointment' })
  @IsString()
  @MinLength(2)
  @MaxLength(300)
  title!: string;

  @ApiPropertyOptional({ example: 'Call the clinic and confirm the referral has been received.' })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({ enum: TodoPriority, example: TodoPriority.MEDIUM, default: TodoPriority.MEDIUM })
  @IsOptional()
  @IsEnum(TodoPriority)
  priority?: TodoPriority;

  @ApiPropertyOptional({ enum: TodoStatus, example: TodoStatus.PENDING, default: TodoStatus.PENDING })
  @IsOptional()
  @IsEnum(TodoStatus)
  status?: TodoStatus;

  @ApiPropertyOptional({ example: 'caregiver@example.com' })
  @IsOptional()
  @ValidateIf((_object, value) => value !== '')
  @IsEmail()
  @MaxLength(255)
  assignedToEmail?: string;

  @ApiPropertyOptional({ example: 'Care coordinator' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  assignedToName?: string;

  @ApiPropertyOptional({ format: 'uuid', description: 'Care recipient profile this task is assigned to.' })
  @Transform(({ value }) => (value === '' || value === null ? undefined : value))
  @IsOptional()
  @IsUUID()
  assignedProfileId?: string | null;

  @ApiPropertyOptional({ format: 'uuid', description: 'Medical category contact related to this task.' })
  @Transform(({ value }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsUUID()
  medicalContactId?: string | null;

  @ApiPropertyOptional({ example: '2026-06-20' })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'Due date must be in YYYY-MM-DD format.' })
  dueDate?: string;

  @ApiPropertyOptional({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  notifyOnComplete?: boolean;
}
