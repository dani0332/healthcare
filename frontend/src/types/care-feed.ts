export type CareFeedNote = {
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

export type CareFeedPendingWish = {
  id: string;
  senderName: string;
  senderEmail: string | null;
  message: string;
  createdAt: string;
};

export type PublicWellWish = Omit<CareFeedPendingWish, 'senderEmail'>;

export type CareFeedSettings = {
  wellWishesEnabled: boolean;
  publicSlug: string | null;
  shareUrl: string | null;
};

export type CareFeedResponse = {
  profileId: string;
  currentUserId: string;
  currentUserName: string;
  currentUserRole: string | null;
  isAdmin: boolean;
  canEdit: boolean;
  isSelf: boolean;
  firstName: string;
  title: string;
  notes: CareFeedNote[];
  settings: CareFeedSettings;
  pendingWishes: CareFeedPendingWish[];
};

export type CreateCareFeedNoteInput = {
  profileId: string;
  content: string;
  parentId?: string;
};

export type UpdateCareFeedNoteInput = {
  content: string;
};

export type UpdateCareFeedSettingsInput = {
  wellWishesEnabled: boolean;
};

export type PublicCarePageResponse = {
  profileId: string;
  firstName: string;
  bio: string | null;
  wishes: PublicWellWish[];
};

export type SubmitWellWishInput = {
  profileId: string;
  senderName: string;
  senderEmail?: string;
  message: string;
  website?: string;
  captchaToken?: string;
};

export type SubmitWellWishResponse = {
  success: true;
};
