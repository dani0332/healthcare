import { ContactEntity } from './entities/contact.entity';

export type ContactResponse = {
  id: string;
  owner_id: string;
  profile_id: string | null;
  category: string;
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

export function mapContactEntity(contact: ContactEntity): ContactResponse {
  return {
    id: contact.id,
    owner_id: contact.ownerId,
    profile_id: contact.profileId,
    category: contact.category,
    first_name: contact.firstName,
    last_name: contact.lastName,
    organization: contact.organization,
    title: contact.title,
    email: contact.email,
    phone: contact.phone,
    phone_alt: contact.phoneAlt,
    address: contact.address,
    city: contact.city,
    state: contact.state,
    zip: contact.zip,
    notes: contact.notes,
    is_favorite: contact.isFavorite,
    created_at: contact.createdAt.toISOString(),
    updated_at: contact.updatedAt.toISOString(),
  };
}
