import { ContactEntity } from './entities/contact.entity';

/**
 * What to call this contact.
 *
 * Sent with every contact so each list, search result and detail view does not re-derive it
 * — and in particular so none of them renders an empty name for a business, which has no
 * first or last name at all.
 */
function contactDisplayName(contact: ContactEntity) {
  const person = [contact.firstName, contact.lastName].map((part) => part?.trim()).filter(Boolean).join(' ');
  return contact.organization?.trim() && !person ? contact.organization.trim() : person || contact.organization?.trim() || 'Contact';
}

export type ContactResponse = {
  id: string;
  owner_id: string;
  profile_id: string | null;
  category: string;
  contact_type: string;
  /** One field every list, search result and detail view can render. */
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

export function mapContactEntity(contact: ContactEntity): ContactResponse {
  return {
    id: contact.id,
    owner_id: contact.ownerId,
    profile_id: contact.profileId,
    category: contact.category,
    contact_type: contact.contactType,
    display_name: contactDisplayName(contact),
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
