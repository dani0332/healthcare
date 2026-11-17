export type MessagingParticipantKind = 'user' | 'admin';
export type MessagingAudience = 'patient' | 'caregiver' | 'admin';
export type ConversationKind = 'direct' | 'group';

export type ConversationParticipant = {
  id: string;
  kind: MessagingParticipantKind;
  /** The participant row's own id — what removing someone from a group addresses. */
  participantId: string;
  name: string;
  email: string | null;
  audience: MessagingAudience;
  isOwner: boolean;
  isYou: boolean;
};

export type ConversationMessagePreview = {
  id: string;
  body: string;
  senderName: string;
  createdAt: string;
  fromYou: boolean;
};

export type Conversation = {
  id: string;
  kind: ConversationKind;
  title: string;
  profileId: string | null;
  participants: ConversationParticipant[];
  createdAt: string;
  lastMessageAt: string | null;
};

export type ConversationListItem = Conversation & {
  unreadCount: number;
  lastReadAt: string | null;
  lastMessage: ConversationMessagePreview | null;
};

export type ChatMessage = {
  id: string;
  conversationId: string;
  body: string;
  senderName: string;
  senderKind: MessagingParticipantKind;
  senderId: string | null;
  fromYou: boolean;
  createdAt: string;
};

export type ConversationMessagesResponse = {
  messages: ChatMessage[];
  hasMore: boolean;
  conversation: Conversation;
  lastReadAt: string | null;
};

export type MessagingDirectoryEntry = {
  kind: MessagingParticipantKind;
  id: string;
  name: string;
  email: string;
  audience: MessagingAudience;
  isActive: boolean;
};

export type ParticipantRefInput = { kind: MessagingParticipantKind; id: string };

export type StartDirectConversationInput = {
  participant: ParticipantRefInput;
  profileId?: string;
  body?: string;
};

export type CreateGroupConversationInput = {
  title: string;
  participants: ParticipantRefInput[];
  profileId?: string;
  body?: string;
};
