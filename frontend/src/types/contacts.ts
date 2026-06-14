export type ContactCategory = 'medical' | 'care_circle' | 'legal' | 'general';

export type ContactRecord = {
  id: string;
  owner_id: string;
  profile_id: string | null;
  category: ContactCategory;
  first_name: string;
  last_name: string | null;
  organization: string | null;
  title: string | null;
  email: string | null;
  phone: string | null;
  phone_alt: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  zip: string | null;
  notes: string | null;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
};

export type ContactQuery = {
  profileId?: string;
  category?: ContactCategory;
};

export type ContactUpsertInput = {
  profileId?: string | null;
  category: ContactCategory;
  firstName: string;
  lastName?: string;
  organization?: string;
  title?: string;
  email?: string;
  phone?: string;
  phoneAlt?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
  notes?: string;
  isFavorite?: boolean;
};

export type ContactFavoriteInput = {
  contactId: string;
  isFavorite: boolean;
};
