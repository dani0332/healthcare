import { IsString, IsUUID, IsOptional, MaxLength, IsNotEmpty } from 'class-validator';

/**
 * DTO for creating a real-time care feed note via WebSocket
 */
export class CreateCareFeedNoteWebSocketDto {
  @IsUUID()
  profileId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content!: string;

  @IsUUID()
  @IsOptional()
  parentId?: string;
}

/**
 * DTO for updating a care feed note via WebSocket
 */
export class UpdateCareFeedNoteWebSocketDto {
  @IsUUID()
  noteId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  content!: string;
}

/**
 * DTO for deleting a care feed note via WebSocket
 */
export class DeleteCareFeedNoteWebSocketDto {
  @IsUUID()
  noteId!: string;
}

/**
 * DTO for typing indicator
 */
export class TypingIndicatorDto {
  @IsUUID()
  profileId!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  typingAt?: string;
}

/**
 * Response DTO for real-time events
 */
export class CareFeedNoteWebSocketResponseDto {
  id!: string;
  profileId!: string;
  parentId!: string | null;
  depth!: number;
  isPinned!: boolean;
  isDeleted!: boolean;
  authorId!: string;
  authorName!: string;
  authorRole!: string;
  content!: string;
  createdAt!: Date;
  updatedAt!: Date;
  action?: 'created' | 'updated' | 'deleted';
}

/**
 * Typing indicator response
 */
export class TypingIndicatorResponseDto {
  userId!: string;
  userName!: string;
  profileId!: string;
  isTyping!: boolean;
}

/**
 * User presence response
 */
export class UserPresenceResponseDto {
  userId!: string;
  userName!: string;
  profileId!: string;
  isOnline!: boolean;
  connectedAt?: Date;
  lastActivityAt?: Date;
}

/**
 * Error response for WebSocket
 */
export class WebSocketErrorDto {
  error!: string;
  message!: string;
  code!: string;
  timestamp!: Date;
}
