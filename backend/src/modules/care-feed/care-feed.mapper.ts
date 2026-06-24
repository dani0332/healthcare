import { CareFeedNoteEntity } from './entities/care-feed-note.entity';
import { QrVisibilityEntity } from '../qr/entities/qr-visibility.entity';
import { WellWishEntity } from '../well-wishes/entities/well-wish.entity';

export type CareFeedNoteResponse = {
  id: string;
  profileId: string;
  parentId: string | null;
  depth: number;
  isPinned: boolean;
  isDeleted: boolean;
  authorId: string;
  authorName: string;
  authorRole: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
};

export type PendingWellWishResponse = {
  id: string;
  senderName: string;
  senderEmail: string | null;
  message: string;
  createdAt: string;
};

export type PublicWellWishResponse = Omit<PendingWellWishResponse, 'senderEmail'>;

export type CareFeedSettingsResponse = {
  wellWishesEnabled: boolean;
  publicSlug: string | null;
  shareUrl: string | null;
};

export function mapCareFeedNoteEntity(entity: CareFeedNoteEntity, authorRole?: string | null): CareFeedNoteResponse {
  return {
    id: entity.id,
    profileId: entity.profileId,
    parentId: entity.parentId,
    depth: entity.depth,
    isPinned: entity.isPinned,
    isDeleted: entity.isDeleted,
    authorId: entity.authorId,
    authorName: entity.authorName,
    authorRole: authorRole ?? entity.authorRole ?? null,
    content: entity.content,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}

export function mapWellWishEntity(entity: WellWishEntity): PendingWellWishResponse {
  return {
    id: entity.id,
    senderName: entity.senderName,
    senderEmail: entity.senderEmail,
    message: entity.message,
    createdAt: entity.createdAt.toISOString(),
  };
}

export function mapPublicWellWishEntity(entity: WellWishEntity): PublicWellWishResponse {
  return {
    id: entity.id,
    senderName: entity.senderName,
    message: entity.message,
    createdAt: entity.createdAt.toISOString(),
  };
}

export function mapCareFeedSettings(entity: QrVisibilityEntity | null, frontendUrl: string): CareFeedSettingsResponse {
  const publicSlug = entity?.publicSlug ?? null;

  return {
    wellWishesEnabled: entity?.wellWishesEnabled ?? false,
    publicSlug,
    shareUrl: publicSlug ? `${frontendUrl}/circle/${encodeURIComponent(publicSlug)}` : null,
  };
}
