'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { useCreateContactMutation, useDeleteContactMutation, useGetContactsQuery, useSetContactFavoriteMutation, useUpdateContactMutation } from '@/store/api/contactsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { CONTACT_CATEGORY_COLORS, CONTACT_CATEGORY_LABELS } from '@/lib/contacts';
import type { ContactCategory, ContactRecord, ContactUpsertInput } from '@/types/contacts';
import { ContactForm } from './contact-form';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';

const categories: (ContactCategory | null)[] = [null, 'medical', 'care_circle', 'legal', 'general'];

function CategoryBadge({ category }: { category: ContactCategory }) {
  const colors = CONTACT_CATEGORY_COLORS[category];
  return (
    <span className="inline-flex min-h-8 items-center rounded-md px-3 py-1 text-sm font-medium" style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}>
      {CONTACT_CATEGORY_LABELS[category]}
    </span>
  );
}

function ContactCard({
  contact,
  onEdit,
  onDelete,
  onToggleFavorite,
  canEdit,
  canDelete,
}: {
  contact: ContactRecord;
  onEdit: (contact: ContactRecord) => void;
  onDelete: (contactId: string) => void;
  onToggleFavorite: (contactId: string, isFavorite: boolean) => void;
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  // The server composes this: a business has no first or last name, so joining those two
  // fields renders an empty cell for one.
  const fullName = contact.display_name;

  return (
    <article className="rounded-2xl border border-[#DDE7E1] bg-white shadow-sm transition-all duration-200">
      <div className="flex cursor-pointer items-start justify-between gap-3 p-5" onClick={() => setExpanded((value) => !value)}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {contact.is_favorite ? <span className="text-xs font-semibold text-[#E8B86D]">Favorite</span> : null}
            <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">{fullName}</h3>
            <CategoryBadge category={contact.category} />
          </div>
          {contact.title || contact.organization ? <p className="mt-1 text-sm text-[#5C6D5F]">{[contact.title, contact.organization].filter(Boolean).join(' - ')}</p> : null}
          {contact.phone ? (
            <span className="mt-1 block text-sm font-medium text-[#315C42]">
              {contact.phone}
            </span>
          ) : null}
          {contact.email ? (
            <span className="mt-0.5 block text-sm text-[#5C6D5F]">
              {contact.email}
            </span>
          ) : null}
        </div>
        <span className={`text-[#8A9A8D] transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}>v</span>
      </div>

      {expanded ? (
        <div className="border-t border-[#DDE7E1] px-5 pb-5 pt-4">
          <dl className="space-y-2 text-sm">
            {contact.phone_alt ? (
              <div className="flex gap-2">
                <dt className="w-28 shrink-0 text-[#8A9A8D]">Alt phone</dt>
                <dd className="text-[#315C42]">{contact.phone_alt}</dd>
              </div>
            ) : null}
            {contact.address ? (
              <div className="flex gap-2">
                <dt className="w-28 shrink-0 text-[#8A9A8D]">Address</dt>
                <dd className="text-[#1A2E22]">
                  {contact.address}
                  {contact.city || contact.state || contact.zip ? <span className="block">{[contact.city, contact.state, contact.zip].filter(Boolean).join(', ')}</span> : null}
                </dd>
              </div>
            ) : null}
            {contact.notes ? (
              <div className="flex gap-2">
                <dt className="w-28 shrink-0 text-[#8A9A8D]">Notes</dt>
                <dd className="text-[#5C6D5F]">{contact.notes}</dd>
              </div>
            ) : null}
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            {canEdit ? (
            <button
              type="button"
              onClick={() => onToggleFavorite(contact.id, !contact.is_favorite)}
              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#B8D9C2] bg-white px-3 text-xs font-semibold text-[#0B8738] transition hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/20"
            >
              {contact.is_favorite ? 'Unfavorite' : 'Favorite'}
            </button>
            ) : null}
            {canEdit ? (
            <button type="button" onClick={() => onEdit(contact)} className="inline-flex min-h-9 items-center justify-center rounded-lg border border-[#B8D9C2] bg-white px-3 text-xs font-semibold text-[#0B8738] transition hover:bg-[#F1F8F3] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/20">
              Edit
            </button>
            ) : null}
            {canDelete ? (
            <button type="button" onClick={() => onDelete(contact.id)} className="rounded-full border border-[#c45c4a]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] transition-colors">
              Delete
            </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </article>
  );
}

function ContactsTable({
  contacts,
  onEdit,
  onDelete,
  onToggleFavorite,
  canEdit,
  canDelete,
}: {
  contacts: ContactRecord[];
  onEdit: (contact: ContactRecord) => void;
  onDelete: (contactId: string) => void;
  onToggleFavorite: (contactId: string, isFavorite: boolean) => void;
  canEdit: boolean;
  canDelete: boolean;
}) {
  return (
    <div className="min-w-0 overflow-hidden rounded-xl border border-[#E1E9E4] bg-white">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1080px] table-fixed text-left text-sm text-[#26382E]">
          <colgroup>
            <col className="w-[15%]" />
            <col className="w-[12%]" />
            <col className="w-[18%]" />
            <col className="w-[16%]" />
            <col className="w-[17%]" />
            <col className="w-[17%]" />
            <col className="w-[5%]" />
          </colgroup>
          <thead className="border-b border-[#E1E9E4] bg-[#F5F7F6] text-xs font-medium uppercase tracking-[0.02em] text-[#26382E]">
            <tr><th className="px-6 py-4">Name</th><th className="px-4 py-4">Category</th><th className="px-4 py-4">Organization / Role</th><th className="px-4 py-4">Phone</th><th className="px-4 py-4">Email</th><th className="px-4 py-4">Location</th><th className="px-4 py-4 text-right">Action</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E1E9E4]">
            {contacts.map((contact) => {
              const fullName = contact.display_name;
              return (
                <tr key={contact.id} className="h-[88px] align-middle transition-colors hover:bg-[#F8FBF9]">
                  <td className="px-6 py-4 font-semibold text-[#1A2E22]">{contact.is_favorite ? <span className="mr-2 text-[#C28B2C]" title="Favorite">*</span> : null}{fullName}</td>
                  <td className="px-4 py-4"><CategoryBadge category={contact.category} /></td>
                  <td className="px-4 py-4 text-[#26382E]">{[contact.organization, contact.title].filter(Boolean).join(' - ') || '-'}</td>
                  <td className="px-4 py-4 whitespace-nowrap">{contact.phone ? <span className="font-normal text-[#26382E]">{contact.phone}</span> : '-'}</td>
                  <td className="px-4 py-4 whitespace-nowrap">{contact.email ? <span className="text-[#26382E]">{contact.email}</span> : '-'}</td>
                  <td className="max-w-[220px] truncate px-4 py-4 text-[#26382E]">{[contact.city, contact.state, contact.zip].filter(Boolean).join(', ') || contact.address || '-'}</td>
                  <td className="px-4 py-4"><div className="flex justify-end"><TableActionsMenu label={`Actions for ${fullName}`} items={[...(canEdit ? [{ label: contact.is_favorite ? 'Remove favorite' : 'Add favorite', onSelect: () => onToggleFavorite(contact.id, !contact.is_favorite) }, { label: 'Edit', onSelect: () => onEdit(contact) }] : []), ...(canDelete ? [{ label: 'Delete', onSelect: () => onDelete(contact.id), destructive: true }] : [])]} /></div></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ContactsPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: profiles = [] } = useGetProfilesQuery();
  const { data: contacts = [], isLoading, isFetching, isError } = useGetContactsQuery();
  const [createContact, { isLoading: isCreating }] = useCreateContactMutation();
  const [updateContact, { isLoading: isUpdating }] = useUpdateContactMutation();
  const [deleteContact, { isLoading: isDeleting }] = useDeleteContactMutation();
  const [setContactFavorite, { isLoading: isTogglingFavorite }] = useSetContactFavoriteMutation();
  const initialCategory = searchParams.get('category') as ContactCategory | null;
  const initialProfileId = searchParams.get('profileId') ?? '';
  const [categoryFilter, setCategoryFilter] = useState<ContactCategory | null>(
    categories.includes(initialCategory) ? initialCategory : null,
  );
  const [profileFilter, setProfileFilter] = useState(initialProfileId);
  const [showForm, setShowForm] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactRecord | null>(null);
  const modalRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  // Contacts can be filtered to one profile or shown across all of them, so the permission
  // is resolved against whichever profile is in view — the filter when one is set, the
  // active profile otherwise.
  const { can } = useProfilePermissions(profileFilter || null);
  const canAddContact = can('contacts.add');
  const canEditContact = can('contacts.edit');
  const canDeleteContact = can('contacts.delete');

  useEffect(() => {
    const nextCategory = searchParams.get('category') as ContactCategory | null;
    const nextProfile = searchParams.get('profileId') ?? '';
    setCategoryFilter(categories.includes(nextCategory) ? nextCategory : null);
    setProfileFilter(nextProfile);
  }, [searchParams]);

  useEffect(() => {
    if (!showForm) {
      previousFocusRef.current?.focus();
      return;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = modalRef.current;
    if (!modal) return;

    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable[0]?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setShowForm(false);
        setEditingContact(null);
        return;
      }

      if (event.key !== 'Tab') return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    modal.addEventListener('keydown', handleKeyDown);
    return () => modal.removeEventListener('keydown', handleKeyDown);
  }, [showForm]);

  const filteredContacts = useMemo(() => {
    return contacts.filter((contact) => {
      if (categoryFilter && contact.category !== categoryFilter) {
        return false;
      }

      if (profileFilter && contact.profile_id !== profileFilter) {
        return false;
      }

      return true;
    });
  }, [categoryFilter, contacts, profileFilter]);

  const profileFilterOptions = useMemo<ThemedSelectOption<string>[]>(
    () => [
      { value: '', label: 'All profiles' },
      ...profiles.map((profile) => ({ value: profile.id, label: profile.fullName })),
    ],
    [profiles],
  );

  async function handleSave(data: ContactUpsertInput) {
    try {
      if (editingContact) {
        await updateContact({ contactId: editingContact.id, data }).unwrap();
        toast.success('Contact updated.');
      } else {
        await createContact(data).unwrap();
        toast.success('Contact added.');
      }

      setShowForm(false);
      setEditingContact(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not save this contact.');
    }
  }

  async function handleDelete(contactId: string) {
    if (!window.confirm('Delete this contact?')) {
      return;
    }

    try {
      await deleteContact(contactId).unwrap();
      toast.success('Contact deleted.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not delete this contact.');
    }
  }

  async function handleToggleFavorite(contactId: string, isFavorite: boolean) {
    try {
      await setContactFavorite({ contactId, isFavorite }).unwrap();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'We could not update this favorite.');
    }
  }

  function updateFilters(nextCategory: ContactCategory | null, nextProfile: string) {
    setCategoryFilter(nextCategory);
    setProfileFilter(nextProfile);
    const params = new URLSearchParams();
    if (nextCategory) params.set('category', nextCategory);
    if (nextProfile) params.set('profileId', nextProfile);
    router.replace(params.toString() ? `/contacts?${params.toString()}` : '/contacts', { scroll: false });
  }

  return (
    <div className="min-w-0 space-y-8">
      <section>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[36px] font-medium leading-tight tracking-[-0.03em] text-[#1A2E22] sm:text-[38px]">Contacts</h1>
            <p className="mt-2 text-lg leading-6 text-[#789087]">Medical providers, legal advisors, care team, and more.</p>
          </div>
          {canAddContact ? (
          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setShowForm(true);
            }}
            className="inline-flex min-h-12 items-center justify-center gap-2 self-start rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 5v14M5 12h14" strokeLinecap="round" />
            </svg>
            Add Contact
          </button>
          ) : null}
        </div>
      </section>

      <section className="min-w-0 rounded-xl border border-[#E1E9E4] bg-white p-6 sm:p-7">
        <div className="mb-6 flex min-w-0 flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex min-w-0 gap-2 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
            {categories.map((category) => (
              <button
                key={category ?? 'all'}
                type="button"
                onClick={() => updateFilters(category, profileFilter)}
                className={`inline-flex h-8 shrink-0 items-center rounded-[4px] border px-5 text-xs font-medium transition-colors ${
                  categoryFilter === category ? 'border-[#0B8738] bg-[#0B8738] text-white' : 'border-[#D6E0DA] bg-white text-[#26382E] hover:border-[#0B8738] hover:bg-[#F3F8F4]'
                }`}
              >
                {category ? CONTACT_CATEGORY_LABELS[category] : 'All'}
              </button>
            ))}
          </div>
          {profiles.length > 0 ? (
            <>
              <span className="sr-only">Filter by profile</span>
              <ThemedSelect
                ariaLabel="Filter contacts by profile"
                value={profileFilter}
                options={profileFilterOptions}
                onChange={(value) => updateFilters(categoryFilter, value)}
                className="min-h-12 min-w-[145px] rounded-lg border-[#D6E0DA] bg-white text-sm font-normal text-[#26382E] hover:bg-[#F6FAF7]"
                menuWidth={220}
              />
            </>
          ) : null}
        </div>

        {isLoading || isFetching ? (
          <div className="rounded-2xl border border-[#DDE7E1] bg-white px-6 py-12 text-center text-[#5C6D5F]">Loading contacts...</div>
        ) : isError ? (
          <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-8 text-sm text-[#7a3d32]">We could not load contacts right now.</div>
        ) : filteredContacts.length === 0 ? (
          <div className="rounded-2xl border border-[#DDE7E1] bg-white px-6 py-12 text-center">
            <p className="text-[#5C6D5F]">No contacts yet.</p>
            {canAddContact ? (
            <button
              type="button"
              onClick={() => {
                setEditingContact(null);
                setShowForm(true);
              }}
              className="mt-4 inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M12 5v14M5 12h14" strokeLinecap="round" />
              </svg>
              Add first contact
            </button>
            ) : null}
          </div>
        ) : (
          <ContactsTable
            contacts={filteredContacts}
            onEdit={(selected) => {
              setEditingContact(selected);
              setShowForm(true);
            }}
            onDelete={handleDelete}
            onToggleFavorite={handleToggleFavorite}
            canEdit={canEditContact}
            canDelete={canDeleteContact}
          />
        )}
      </section>

      {showForm ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-[rgba(0,0,0,0.72)] backdrop-blur-[2px]"
            onClick={() => {
              setShowForm(false);
              setEditingContact(null);
            }}
            aria-hidden
          />
          <div ref={modalRef} className="relative max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E1E9E4] bg-white p-6 shadow-[0_24px_70px_rgba(26,46,34,0.2)] sm:p-10">
            <h2 className="mb-6 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-[26px] font-medium leading-tight text-[#1A2E22]">{editingContact ? 'Edit Contact' : 'Add Contact'}</h2>
            <ContactForm
              profiles={profiles}
              initialValues={editingContact}
              isSaving={isCreating || isUpdating || isDeleting || isTogglingFavorite}
              onCancel={() => {
                setShowForm(false);
                setEditingContact(null);
              }}
              onSubmit={handleSave}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
