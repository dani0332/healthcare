export type ContactCategory = 'medical' | 'care_circle' | 'legal' | 'general';

/** A person, or a business with no first or last name of its own. */
export type ContactType = 'individual' | 'organization';

export type ContactRecord = {
  id: string;
  owner_id: string;
  profile_id: string | null;
  category: ContactCategory;
  contact_type: ContactType;
  /** What to render. A business has no first or last name, so this is the only safe source. */
  display_name: string;
  first_name: string | null;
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
  contactType?: ContactType;
  firstName?: string;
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
