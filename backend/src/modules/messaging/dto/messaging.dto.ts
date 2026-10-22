import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { MESSAGE_MAX_LENGTH } from '../entities/message.entity';

export class ParticipantRefDto {
  @ApiProperty({ enum: ['user', 'admin'] })
  @IsIn(['user', 'admin'])
  kind!: 'user' | 'admin';

  @ApiProperty()
  @IsUUID()
  id!: string;
}

export class StartDirectConversationDto {
  @ApiProperty({ type: ParticipantRefDto })
  @ValidateNested()
  @Type(() => ParticipantRefDto)
  participant!: ParticipantRefDto;

  @ApiPropertyOptional({ description: 'The care profile this thread is about, when it is about one.' })
  @IsOptional()
  @IsUUID()
  profileId?: string;

  @ApiPropertyOptional({ description: 'Sent as the first message, so starting a thread and saying something is one call.' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(MESSAGE_MAX_LENGTH)
  body?: string;
}

export class CreateGroupConversationDto {
  @ApiProperty({ example: 'Dad — weekend cover' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Give the group a name.' })
  @MaxLength(150)
  title!: string;

  @ApiProperty({ type: [ParticipantRefDto], description: 'Everyone besides you. The creator is added automatically.' })
  @IsArray()
  // A cap, not a judgement about group size: without one a single request could fan out
  // unbounded inserts, and 50 is already far past the size any family care circle reaches.
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ParticipantRefDto)
  participants!: ParticipantRefDto[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  profileId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(MESSAGE_MAX_LENGTH)
  body?: string;
}

export class AddParticipantsDto {
  @ApiProperty({ type: [ParticipantRefDto] })
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ParticipantRefDto)
  participants!: ParticipantRefDto[];
}

export class RenameConversationDto {
  @ApiProperty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Give the group a name.' })
  @MaxLength(150)
  title!: string;
}

export class SendMessageDto {
  @ApiProperty({ maxLength: MESSAGE_MAX_LENGTH })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1, { message: 'Type a message before sending.' })
  @MaxLength(MESSAGE_MAX_LENGTH)
  body!: string;
}

export class ListMessagesQueryDto {
  @ApiPropertyOptional({ default: 50, maximum: 200 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;

  @ApiPropertyOptional({ description: 'Returns messages older than this one, for scrolling back.' })
  @IsOptional()
  @IsUUID()
  before?: string;
}

export class MessagingDirectoryQueryDto {
  @ApiPropertyOptional({ description: 'Matches name or email.' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  search?: string;

  @ApiPropertyOptional({ enum: ['patient', 'caregiver', 'admin'], description: 'Narrows the directory to one audience.' })
  @IsOptional()
  @IsIn(['patient', 'caregiver', 'admin'])
  audience?: 'patient' | 'caregiver' | 'admin';

  @ApiPropertyOptional({ default: false, description: 'Admins only: include deactivated accounts.' })
  @IsOptional()
  @Transform(({ value }) => (value === 'true' ? true : value === 'false' ? false : value))
  @IsBoolean()
  includeInactive?: boolean;
}
