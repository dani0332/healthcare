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
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';

const categories: (ContactCategory | null)[] = [null, 'medical', 'care_circle', 'legal', 'general'];

function CategoryBadge({ category }: { category: ContactCategory }) {
  const colors = CONTACT_CATEGORY_COLORS[category];
  return (
    <span className="rounded-full px-2.5 py-0.5 text-xs font-semibold" style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}>
      {CONTACT_CATEGORY_LABELS[category]}
    </span>
  );
}

function ContactCard({
  contact,
  onEdit,
  onDelete,
  onToggleFavorite,
}: {
  contact: ContactRecord;
  onEdit: (contact: ContactRecord) => void;
  onDelete: (contactId: string) => void;
  onToggleFavorite: (contactId: string, isFavorite: boolean) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const fullName = [contact.first_name, contact.last_name].filter(Boolean).join(' ');

  return (
    <article className="rounded-2xl border border-[#E8E0D8] bg-white shadow-sm transition-all duration-200">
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
        <div className="border-t border-[#E8E0D8] px-5 pb-5 pt-4">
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
            <button
              type="button"
              onClick={() => onToggleFavorite(contact.id, !contact.is_favorite)}
              className="rounded-full border border-[#3B6B4E]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#315C42] hover:bg-[#EBF4EE] transition-colors"
            >
              {contact.is_favorite ? 'Unfavorite' : 'Favorite'}
            </button>
            <button type="button" onClick={() => onEdit(contact)} className="rounded-full border border-[#3B6B4E]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#315C42] hover:bg-[#EBF4EE] transition-colors">
              Edit
            </button>
            <button type="button" onClick={() => onDelete(contact.id)} className="rounded-full border border-[#c45c4a]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] transition-colors">
              Delete
            </button>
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
}: {
  contacts: ContactRecord[];
  onEdit: (contact: ContactRecord) => void;
  onDelete: (contactId: string) => void;
  onToggleFavorite: (contactId: string, isFavorite: boolean) => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
            <tr><th className="px-5 py-3">Name</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Organization / role</th><th className="px-4 py-3">Phone</th><th className="px-4 py-3">Email</th><th className="px-4 py-3">Location</th><th className="px-5 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E8E0D8]">
            {contacts.map((contact) => {
              const fullName = [contact.first_name, contact.last_name].filter(Boolean).join(' ');
              return (
                <tr key={contact.id} className="align-top hover:bg-[#FDF8F4]">
                  <td className="px-5 py-4 font-semibold text-[#1A2E22]">{contact.is_favorite ? <span className="mr-2 text-[#C28B2C]" title="Favorite">*</span> : null}{fullName}</td>
                  <td className="px-4 py-4"><CategoryBadge category={contact.category} /></td>
                  <td className="px-4 py-4 text-[#5C6D5F]">{[contact.organization, contact.title].filter(Boolean).join(' - ') || '-'}</td>
                  <td className="px-4 py-4">{contact.phone ? <span className="font-medium text-[#315C42]">{contact.phone}</span> : '-'}</td>
                  <td className="px-4 py-4">{contact.email ? <span className="text-[#315C42]">{contact.email}</span> : '-'}</td>
                  <td className="max-w-[220px] px-4 py-4 text-[#5C6D5F]">{[contact.city, contact.state, contact.zip].filter(Boolean).join(', ') || contact.address || '-'}</td>
                  <td className="px-5 py-4"><TableActionsMenu label={`Actions for ${fullName}`} items={[{ label: contact.is_favorite ? 'Remove favorite' : 'Add favorite', onSelect: () => onToggleFavorite(contact.id, !contact.is_favorite) }, { label: 'Edit', onSelect: () => onEdit(contact) }, { label: 'Delete', onSelect: () => onDelete(contact.id), destructive: true }]} /></td>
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
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">Contacts</h1>
            <p className="mt-1 text-sm text-[#5C6D5F]">Medical providers, legal advisors, care team, and more.</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingContact(null);
              setShowForm(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-px hover:bg-[#315C42]"
          >
            + Add contact
          </button>
        </div>
      </section>

      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {categories.map((category) => (
              <button
                key={category ?? 'all'}
                type="button"
                onClick={() => updateFilters(category, profileFilter)}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  categoryFilter === category ? 'border border-[#3B6B4E] bg-[#3B6B4E] text-white shadow-sm' : 'border border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                }`}
              >
                {category ? CONTACT_CATEGORY_LABELS[category] : 'All'}
              </button>
            ))}
          </div>
        </div>

        {profiles.length > 1 ? (
          <div className="mb-5">
            <span className="sr-only">
              Filter by profile
            </span>
            <ThemedSelect
              ariaLabel="Filter contacts by profile"
              value={profileFilter}
              options={profileFilterOptions}
              onChange={(value) => updateFilters(categoryFilter, value)}
              className="min-h-[42px] min-w-[12rem] rounded-xl border-[#3B6B4E]/35 bg-white text-[#315C42] hover:bg-[#F6FAF7]"
              menuWidth={220}
            />
          </div>
        ) : null}

        {isLoading || isFetching ? (
          <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center text-[#5C6D5F]">Loading contacts...</div>
        ) : isError ? (
          <div className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-6 py-8 text-sm text-[#7a3d32]">We could not load contacts right now.</div>
        ) : filteredContacts.length === 0 ? (
          <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
            <p className="text-[#5C6D5F]">No contacts yet.</p>
            <button
              type="button"
              onClick={() => {
                setEditingContact(null);
                setShowForm(true);
              }}
              className="mt-4 inline-flex rounded-2xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#315C42]"
            >
              Add first contact
            </button>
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
          />
        )}
      </section>

      {showForm ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/30 backdrop-blur-sm"
            onClick={() => {
              setShowForm(false);
              setEditingContact(null);
            }}
            aria-hidden
          />
          <div ref={modalRef} className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
            <h2 className="mb-5 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">{editingContact ? 'Edit contact' : 'Add contact'}</h2>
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
