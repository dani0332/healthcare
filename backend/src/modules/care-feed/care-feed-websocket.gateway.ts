import {
  WebSocketGateway,
  SubscribeMessage,
  OnGatewayInit,
  OnGatewayConnection,
  OnGatewayDisconnect,
  MessageBody,
  ConnectedSocket,
  WsException,
  BaseWsExceptionFilter,
} from '@nestjs/websockets';
import { Injectable, Logger, BadRequestException, UseFilters, UsePipes, ValidationPipe } from '@nestjs/common';
import { Server, Socket } from 'socket.io';
import { JwtService } from '@nestjs/jwt';
import { CareFeedWebSocketService } from './care-feed-websocket.service';
import { AUTH_ACCESS_COOKIE } from '../auth/auth.constants';
import {
  CreateCareFeedNoteWebSocketDto,
  UpdateCareFeedNoteWebSocketDto,
  DeleteCareFeedNoteWebSocketDto,
  TypingIndicatorDto,
} from './dto/websocket.dto';
import { AuthSessionUser, AuthTokenPayload } from '../auth/auth.types';

function resolveGatewayCorsOrigin() {
  const configured = (process.env.FRONTEND_URL || process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || '')
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  if (configured.length > 0) {
    return configured;
  }

  return [];
}

/**
 * Custom WebSocket Exception Filter for proper error handling
 */
@UseFilters(new BaseWsExceptionFilter())
@Injectable()
export class WebSocketExceptionFilter extends BaseWsExceptionFilter {
  catch(exception: any, host: any) {
    const client = host.switchToWs().getClient() as Socket;
    const data = host.switchToWs().getData();

    const error = {
      error: exception.name || 'UnknownError',
      message: exception.message || 'An unknown error occurred',
      code: exception.code || 'WS_ERROR',
      timestamp: new Date().toISOString(),
    };

    client.emit('error', error);
    super.catch(exception, host);
  }
}

/**
 * WebSocket Gateway for real-time care circle chat
 * Handles real-time messaging, typing indicators, and user presence
 */
@WebSocketGateway({
  namespace: '/care-circle',
  cors: {
    origin: resolveGatewayCorsOrigin(),
    credentials: true,
  },
  transports: ['websocket', 'polling'],
  pingInterval: 25000,
  pingTimeout: 60000,
})
@UseFilters(WebSocketExceptionFilter)
export class CareFeedWebSocketGateway implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect {
  private readonly logger = new Logger(CareFeedWebSocketGateway.name);
  server!: Server;

  // Track user sessions: socketId -> { userId, profileIds }
  private userSessions = new Map<string, { userId: string; userName: string; profileIds: Set<string> }>();

  // Track typing users: profileId -> Set<userId>
  private typingUsers = new Map<string, Set<string>>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly careFeedWebSocketService: CareFeedWebSocketService,
  ) {}

  afterInit(server: Server) {
    this.server = server;
    this.logger.log('WebSocket Gateway initialized');

    // Set up middleware for JWT authentication
    this.server.use(this.authMiddleware.bind(this));
  }

  /**
   * JWT Authentication Middleware
   */
  private authMiddleware(socket: Socket, next: (err?: Error) => void) {
    try {
      const token =
        socket.handshake.auth.token ||
        socket.handshake.headers.authorization?.split(' ')[1] ||
        this.readCookie(socket.handshake.headers.cookie, AUTH_ACCESS_COOKIE);

      if (!token) {
        return next(new Error('No authentication token provided'));
      }

      const decoded = this.jwtService.verify<AuthTokenPayload>(token);
      if (decoded.typ !== 'access') {
        return next(new Error('Invalid authentication token'));
      }

      socket.data.user = {
        id: decoded.sub,
        email: decoded.email,
        fullName: decoded.fullName,
        isAdmin: decoded.isAdmin,
        emailVerified: decoded.emailVerified,
        mfaEnabled: decoded.mfaEnabled,
        plan: decoded.plan,
        credentialsUpdatedAt: new Date(decoded.ver),
        sessionId: decoded.sid,
        tokenId: decoded.jti,
      } satisfies AuthSessionUser;
      next();
    } catch (error) {
      this.logger.warn(`Authentication failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      next(new Error('Authentication failed'));
    }
  }

  private readCookie(header: string | undefined, name: string) {
    const entry = header
      ?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${name}=`));

    return entry ? decodeURIComponent(entry.slice(name.length + 1)) : undefined;
  }

  broadcastNoteCreated(profileId: string, note: object) {
    this.server?.to(`profile:${profileId}`).emit('messageReceived', { ...note, action: 'created' });
  }

  broadcastNoteUpdated(profileId: string, note: object) {
    this.server?.to(`profile:${profileId}`).emit('messageUpdated', { ...note, action: 'updated' });
  }

  broadcastNoteDeleted(profileId: string, note: object) {
    this.server?.to(`profile:${profileId}`).emit('messageDeleted', { ...note, action: 'deleted' });
  }

  /**
   * Handle new WebSocket connections
   */
  async handleConnection(client: Socket) {
    try {
      const user = client.data.user as AuthSessionUser;

      if (!user || !user.id) {
        client.disconnect();
        return;
      }

      this.userSessions.set(client.id, {
        userId: user.id,
        userName: user.fullName || user.email,
        profileIds: new Set(),
      });

      this.logger.log(`User ${user.id} connected via socket ${client.id}`);
      client.emit('connected', {
        socketId: client.id,
        userId: user.id,
        message: 'Successfully connected to care circle',
      });
    } catch (error) {
      this.logger.error(`Connection error: ${error instanceof Error ? error.message : 'Unknown error'}`);
      client.disconnect();
    }
  }

  /**
   * Handle client disconnection
   */
  async handleDisconnect(client: Socket) {
    try {
      const session = this.userSessions.get(client.id);

      if (session) {
        // Notify other users that this user is offline
        for (const profileId of session.profileIds) {
          const room = `profile:${profileId}`;
          this.server.to(room).emit('userOffline', {
            userId: session.userId,
            userName: session.userName,
            profileId,
          });

          // Clear typing indicator for this user
          this.typingUsers.get(profileId)?.delete(session.userId);
        }

        this.userSessions.delete(client.id);
        this.logger.log(`User ${session.userId} disconnected`);
      }
    } catch (error) {
      this.logger.error(`Disconnect error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Join a care profile room
   */
  @SubscribeMessage('joinProfile')
  async handleJoinProfile(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { profileId: string },
  ) {
    try {
      const user = client.data.user as AuthSessionUser;
      const { profileId } = data;

      if (!profileId) {
        throw new WsException('Profile ID is required');
      }

      // Verify user has access to this profile
      const canAccess = await this.careFeedWebSocketService.verifyProfileAccess(profileId, user.id);

      if (!canAccess) {
        throw new WsException('Access denied to this profile');
      }

      const room = `profile:${profileId}`;
      client.join(room);

      // Track this profile for the user session
      const session = this.userSessions.get(client.id);
      if (session) {
        session.profileIds.add(profileId);
      }

      // Notify others that user joined
      this.server.to(room).emit('userOnline', {
        userId: user.id,
        userName: user.fullName || user.email,
        profileId,
        connectedAt: new Date(),
      });

      // Send recent messages to the user
      const recentMessages = await this.careFeedWebSocketService.getRecentMessages(profileId, 50);

      client.emit('messageHistory', {
        profileId,
        messages: recentMessages,
        count: recentMessages.length,
      });

      this.logger.log(`User ${user.id} joined profile ${profileId}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to join profile';
      client.emit('error', {
        error: 'JoinError',
        message,
        code: 'JOIN_FAILED',
        timestamp: new Date(),
      });
    }
  }

  /**
   * Leave a care profile room
   */
  @SubscribeMessage('leaveProfile')
  handleLeaveProfile(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { profileId: string },
  ) {
    try {
      const user = client.data.user as AuthSessionUser;
      const { profileId } = data;

      const room = `profile:${profileId}`;
      client.leave(room);

      const session = this.userSessions.get(client.id);
      if (session) {
        session.profileIds.delete(profileId);
      }

      this.server.to(room).emit('userOffline', {
        userId: user.id,
        userName: user.fullName || user.email,
        profileId,
      });

      this.logger.log(`User ${user.id} left profile ${profileId}`);
    } catch (error) {
      this.logger.error(`Leave error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Receive and broadcast a new message
   */
  @SubscribeMessage('sendMessage')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async handleSendMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: CreateCareFeedNoteWebSocketDto,
  ) {
    try {
      const user = client.data.user as AuthSessionUser;

      // Validate input
      if (!dto.profileId || !dto.content) {
        throw new WsException('Profile ID and content are required');
      }

      if (dto.content.trim().length === 0) {
        throw new WsException('Message cannot be empty');
      }

      // Create the message via service
      const message = await this.careFeedWebSocketService.createMessage(user, dto);

      const room = `profile:${dto.profileId}`;

      // Broadcast the message to all users in the room
      this.server.to(room).emit('messageReceived', {
        ...message,
        action: 'created',
      });

      // Clear typing indicator
      const typingSet = this.typingUsers.get(dto.profileId);
      if (typingSet) {
        typingSet.delete(user.id);
      }

      this.logger.log(`Message created by ${user.id} in profile ${dto.profileId}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to send message';
      client.emit('error', {
        error: 'SendMessageError',
        message,
        code: 'SEND_FAILED',
        timestamp: new Date(),
      });
    }
  }

  /**
   * Handle message updates
   */
  @SubscribeMessage('updateMessage')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async handleUpdateMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: UpdateCareFeedNoteWebSocketDto,
  ) {
    try {
      const user = client.data.user as AuthSessionUser;

      if (!dto.noteId || !dto.content) {
        throw new WsException('Note ID and content are required');
      }

      const message = await this.careFeedWebSocketService.updateMessage(user, dto);

      if (!message) {
        throw new WsException('Message not found');
      }

      const room = `profile:${message.profileId}`;
      this.server.to(room).emit('messageUpdated', {
        ...message,
        action: 'updated',
      });

      this.logger.log(`Message ${dto.noteId} updated by ${user.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update message';
      client.emit('error', {
        error: 'UpdateMessageError',
        message,
        code: 'UPDATE_FAILED',
        timestamp: new Date(),
      });
    }
  }

  /**
   * Handle message deletion
   */
  @SubscribeMessage('deleteMessage')
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }))
  async handleDeleteMessage(
    @ConnectedSocket() client: Socket,
    @MessageBody() dto: DeleteCareFeedNoteWebSocketDto,
  ) {
    try {
      const user = client.data.user as AuthSessionUser;

      if (!dto.noteId) {
        throw new WsException('Note ID is required');
      }

      const message = await this.careFeedWebSocketService.deleteMessage(user, dto.noteId);

      if (!message) {
        throw new WsException('Message not found');
      }

      const room = `profile:${message.profileId}`;
      this.server.to(room).emit('messageDeleted', {
        ...message,
        action: 'deleted',
      });

      this.logger.log(`Message ${dto.noteId} deleted by ${user.id}`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete message';
      client.emit('error', {
        error: 'DeleteMessageError',
        message,
        code: 'DELETE_FAILED',
        timestamp: new Date(),
      });
    }
  }

  /**
   * Handle typing indicator
   */
  @SubscribeMessage('userTyping')
  handleUserTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: TypingIndicatorDto,
  ) {
    try {
      const user = client.data.user as AuthSessionUser;
      const { profileId } = data;

      if (!profileId) {
        throw new WsException('Profile ID is required');
      }

      // Track typing user
      if (!this.typingUsers.has(profileId)) {
        this.typingUsers.set(profileId, new Set());
      }
      this.typingUsers.get(profileId)!.add(user.id);

      const room = `profile:${profileId}`;
      this.server.to(room).emit('userIsTyping', {
        userId: user.id,
        userName: user.fullName || user.email,
        profileId,
        isTyping: true,
      });

      // Auto-clear typing indicator after 3 seconds
      setTimeout(() => {
        const typingSet = this.typingUsers.get(profileId);
        if (typingSet?.has(user.id)) {
          typingSet.delete(user.id);
          this.server.to(room).emit('userStoppedTyping', {
            userId: user.id,
            profileId,
            isTyping: false,
          });
        }
      }, 3000);
    } catch (error) {
      this.logger.error(`Typing indicator error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Request active users in a profile
   */
  @SubscribeMessage('getActiveUsers')
  handleGetActiveUsers(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { profileId: string },
  ) {
    try {
      const { profileId } = data;
      const room = `profile:${profileId}`;

      const activeUsers = Array.from(this.userSessions.values())
        .filter((session) => session.profileIds.has(profileId))
        .map((session) => ({
          userId: session.userId,
          userName: session.userName,
          isOnline: true,
        }));

      client.emit('activeUsers', {
        profileId,
        users: activeUsers,
        count: activeUsers.length,
      });
    } catch (error) {
      this.logger.error(`Get active users error: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Ping handler for connection keep-alive
   */
  @SubscribeMessage('ping')
  handlePing(@ConnectedSocket() client: Socket): void {
    client.emit('pong', { timestamp: Date.now() });
  }
}
