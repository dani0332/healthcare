import { Injectable, Logger, BadRequestException, NotFoundException, ForbiddenException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { CareFeedNoteEntity } from './entities/care-feed-note.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { AuthSessionUser } from '../auth/auth.types';
import {
  CreateCareFeedNoteWebSocketDto,
  UpdateCareFeedNoteWebSocketDto,
  CareFeedNoteWebSocketResponseDto,
} from './dto/websocket.dto';
import { CircleMemberRole, CircleMemberStatus } from '../shared/enums/domain.enums';

/**
 * Service for handling real-time WebSocket operations for care feed
 * Manages message persistence, authorization, and data transformation
 */
@Injectable()
export class CareFeedWebSocketService {
  private readonly logger = new Logger(CareFeedWebSocketService.name);
  private readonly writableRoles = new Set<CircleMemberRole>([
    CircleMemberRole.ADMIN,
    CircleMemberRole.EDITOR,
    CircleMemberRole.CAREGIVER,
  ]);

  constructor(
    @InjectRepository(CareFeedNoteEntity)
    private readonly noteRepository: Repository<CareFeedNoteEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleMemberRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
  ) {}

  /**
   * Verify that a user has access to a specific care profile
   */
  async verifyProfileAccess(profileId: string, userId: string): Promise<boolean> {
    try {
      // Check if profile exists
      const profile = await this.profileRepository.findOne({
        where: { id: profileId, deletedAt: IsNull() },
      });

      if (!profile) {
        return false;
      }

      // Check if user is the profile owner
      if (profile.ownerId === userId) {
        return true;
      }

      // Check if user is a member of the circle
      const member = await this.circleMemberRepository.findOne({
        where: {
          profileId,
          userId,
          status: CircleMemberStatus.ACTIVE,
          inviteAccepted: true,
        },
      });

      return !!member;
    } catch (error) {
      this.logger.error(`Error verifying profile access: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return false;
    }
  }

  /**
   * Get user's role in a care profile
   */
  private async getUserRole(profileId: string, userId: string): Promise<CircleMemberRole | null> {
    try {
      // Check if user is the profile owner
      const profile = await this.profileRepository.findOne({
        where: { id: profileId, ownerId: userId },
      });

      if (profile) {
        return CircleMemberRole.ADMIN;
      }

      // Get user's role as circle member
      const member = await this.circleMemberRepository.findOne({
        where: {
          profileId,
          userId,
          status: CircleMemberStatus.ACTIVE,
          inviteAccepted: true,
        },
      });

      return member?.role || null;
    } catch (error) {
      this.logger.error(`Error getting user role: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return null;
    }
  }

  private assertWritableRole(role: CircleMemberRole | null): asserts role is CircleMemberRole {
    if (!role || !this.writableRoles.has(role)) {
      throw new ForbiddenException('Your care circle role is view-only. Ask the profile owner for editor access to make changes.');
    }
  }

  /**
   * Create a new message in the care feed
   */
  async createMessage(
    user: AuthSessionUser,
    dto: CreateCareFeedNoteWebSocketDto,
  ): Promise<CareFeedNoteWebSocketResponseDto> {
    try {
      // Verify access
      const hasAccess = await this.verifyProfileAccess(dto.profileId, user.id);
      if (!hasAccess) {
        throw new ForbiddenException('Access denied to this profile');
      }

      // Get user's role
      const role = await this.getUserRole(dto.profileId, user.id);
      if (!role) {
        throw new ForbiddenException('User role not found');
      }
      this.assertWritableRole(role);

      // Get parent note if replying
      let parentNote: CareFeedNoteEntity | null = null;
      let depth = 0;

      if (dto.parentId) {
        parentNote = await this.noteRepository.findOne({
          where: { id: dto.parentId },
        });

        if (!parentNote) {
          throw new BadRequestException('Parent message not found');
        }

        if (parentNote.profileId !== dto.profileId) {
          throw new BadRequestException('Parent message does not belong to this profile');
        }

        depth = (parentNote.depth || 0) + 1;

        // Enforce max depth to prevent deeply nested threads
        if (depth > 6) {
          throw new BadRequestException('Message nesting too deep (max 6 levels)');
        }
      }

      // Create and save the note
      const note = this.noteRepository.create({
        profileId: dto.profileId,
        content: dto.content.trim(),
        authorId: user.id,
        authorName: user.fullName || user.email,
        authorRole: role,
        parentId: dto.parentId || null,
        depth,
        isPinned: false,
        isDeleted: false,
      });

      const savedNote = await this.noteRepository.save(note);

      this.logger.log(`Message created: ${savedNote.id} by user ${user.id}`);

      return this.mapNoteToResponse(savedNote);
    } catch (error) {
      this.logger.error(`Error creating message: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  /**
   * Update an existing message
   */
  async updateMessage(
    user: AuthSessionUser,
    dto: UpdateCareFeedNoteWebSocketDto,
  ): Promise<CareFeedNoteWebSocketResponseDto | null> {
    try {
      const note = await this.noteRepository.findOne({
        where: { id: dto.noteId },
      });

      if (!note) {
        throw new NotFoundException('Message not found');
      }

      // Verify user is the author
      if (note.authorId !== user.id) {
        throw new ForbiddenException('You can only edit your own messages');
      }

      // Verify access to profile
      const hasAccess = await this.verifyProfileAccess(note.profileId, user.id);
      if (!hasAccess) {
        throw new ForbiddenException('Access denied to this profile');
      }

      const role = await this.getUserRole(note.profileId, user.id);
      this.assertWritableRole(role);

      // Update the note
      note.content = dto.content.trim();
      note.updatedAt = new Date();

      const updatedNote = await this.noteRepository.save(note);

      this.logger.log(`Message updated: ${updatedNote.id} by user ${user.id}`);

      return this.mapNoteToResponse(updatedNote);
    } catch (error) {
      this.logger.error(`Error updating message: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  /**
   * Delete a message (soft delete)
   */
  async deleteMessage(user: AuthSessionUser, noteId: string): Promise<CareFeedNoteWebSocketResponseDto | null> {
    try {
      const note = await this.noteRepository.findOne({
        where: { id: noteId },
      });

      if (!note) {
        throw new NotFoundException('Message not found');
      }

      // Verify user is the author or admin
      const profile = await this.profileRepository.findOne({
        where: { id: note.profileId },
      });

      if (!profile) {
        throw new NotFoundException('Profile not found');
      }

      const isAuthor = note.authorId === user.id;
      const role = await this.getUserRole(note.profileId, user.id);
      this.assertWritableRole(role);
      const isAdmin = role === CircleMemberRole.ADMIN || profile.ownerId === user.id;

      if (!isAuthor && !isAdmin) {
        throw new ForbiddenException('You can only delete your own messages or be an admin');
      }

      // Soft delete the note
      note.isDeleted = true;
      note.content = '[This message was deleted]';
      note.updatedAt = new Date();

      const deletedNote = await this.noteRepository.save(note);

      this.logger.log(`Message deleted: ${deletedNote.id} by user ${user.id}`);

      return this.mapNoteToResponse(deletedNote);
    } catch (error) {
      this.logger.error(`Error deleting message: ${error instanceof Error ? error.message : 'Unknown error'}`);
      throw error;
    }
  }

  /**
   * Get recent messages for a profile (for message history)
   */
  async getRecentMessages(profileId: string, limit: number = 50): Promise<CareFeedNoteWebSocketResponseDto[]> {
    try {
      const notes = await this.noteRepository.find({
        where: { profileId },
        order: { createdAt: 'DESC' },
        take: limit,
      });

      // Reverse to get chronological order
      return notes.reverse().map((note) => this.mapNoteToResponse(note));
    } catch (error) {
      this.logger.error(`Error fetching recent messages: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return [];
    }
  }

  /**
   * Get threaded messages (replies to a parent message)
   */
  async getThreadedMessages(parentId: string): Promise<CareFeedNoteWebSocketResponseDto[]> {
    try {
      const notes = await this.noteRepository.find({
        where: { parentId },
        order: { createdAt: 'ASC' },
      });

      return notes.map((note) => this.mapNoteToResponse(note));
    } catch (error) {
      this.logger.error(`Error fetching threaded messages: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return [];
    }
  }

  /**
   * Map a CareFeedNoteEntity to response DTO
   */
  private mapNoteToResponse(note: CareFeedNoteEntity): CareFeedNoteWebSocketResponseDto {
    return {
      id: note.id,
      profileId: note.profileId,
      parentId: note.parentId,
      depth: note.depth,
      isPinned: note.isPinned,
      isDeleted: note.isDeleted,
      authorId: note.authorId,
      authorName: note.authorName,
      authorRole: note.authorRole,
      content: note.content,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    };
  }

  /**
   * Count total messages in a profile
   */
  async countMessages(profileId: string): Promise<number> {
    try {
      return await this.noteRepository.count({
        where: { profileId },
      });
    } catch (error) {
      this.logger.error(`Error counting messages: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return 0;
    }
  }

  /**
   * Cleanup old messages (archive or delete based on retention policy)
   * This would be called by a cron job
   */
  async archiveOldMessages(profileId: string, retentionDays: number = 90): Promise<number> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

      const result = await this.noteRepository.update(
        {
          profileId,
          createdAt: cutoffDate,
        },
        {
          isDeleted: true,
          content: '[Message archived]',
        },
      );

      this.logger.log(`Archived ${result.affected} old messages from profile ${profileId}`);
      return result.affected || 0;
    } catch (error) {
      this.logger.error(`Error archiving messages: ${error instanceof Error ? error.message : 'Unknown error'}`);
      return 0;
    }
  }
}
