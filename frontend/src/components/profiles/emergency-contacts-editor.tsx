'use client';

import { useState } from 'react';
import type { CareProfileEmergencyContact } from '@/types/profiles';

/**
 * The emergency contacts on a care profile: add, edit, remove.
 *
 * What was here before was a row of inputs for one contact, and an "Add contact" button that
 * appended an *empty* row underneath. Somebody who filled the fields in and pressed the
 * button -- the obvious reading -- got a blank row and a report that adding a contact does
 * not work. Worse, the save path then dropped any contact that had no phone number, without
 * saying so.
 *
 * So: the button commits what has been typed, the list below is what will be saved, and a
 * contact needs a name and nothing else. Which contacts appear on the LunaTag is set on the
 * LunaTag page, where every other visibility switch lives.
 */

export type EmergencyContactDraft = {
  name: string;
  phone: string;
  relationship: string;
};

const EMPTY_DRAFT: EmergencyContactDraft = { name: '', phone: '', relationship: '' };

type Props = {
  contacts: CareProfileEmergencyContact[];
  onChange: (next: CareProfileEmergencyContact[]) => void;
  max: number;
  fieldClass: string;
  error?: string;
  disabled?: boolean;
};

export function EmergencyContactsEditor({ contacts, onChange, max, fieldClass, error, disabled = false }: Props) {
  const [draft, setDraft] = useState<EmergencyContactDraft>(EMPTY_DRAFT);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [draftError, setDraftError] = useState<string | null>(null);

  const isEditing = editingIndex !== null;
  const atCapacity = !isEditing && contacts.length >= max;

  function commitDraft() {
    const name = draft.name.trim();
    if (!name) {
      setDraftError('Enter a name for this contact.');
      return;
    }

    const next: CareProfileEmergencyContact = {
      name,
      phone: draft.phone.trim(),
      relationship: draft.relationship.trim() || null,
      showOnTag: editingIndex === null ? true : contacts[editingIndex]?.showOnTag !== false,
    };

    if (editingIndex === null) {
      if (contacts.length >= max) {
        setDraftError(`You can save up to ${max} emergency contacts.`);
        return;
      }
      onChange([...contacts, next]);
    } else {
      onChange(contacts.map((contact, index) => (index === editingIndex ? next : contact)));
    }

    setDraft(EMPTY_DRAFT);
    setEditingIndex(null);
    setDraftError(null);
  }

  function startEditing(index: number) {
    const contact = contacts[index];
    if (!contact) return;
    setDraft({ name: contact.name ?? '', phone: contact.phone ?? '', relationship: contact.relationship ?? '' });
    setEditingIndex(index);
    setDraftError(null);
  }

  function cancelEditing() {
    setDraft(EMPTY_DRAFT);
    setEditingIndex(null);
    setDraftError(null);
  }

  function removeContact(index: number) {
    onChange(contacts.filter((_, itemIndex) => itemIndex !== index));
    if (editingIndex === index) {
      cancelEditing();
    } else if (editingIndex !== null && index < editingIndex) {
      setEditingIndex(editingIndex - 1);
    }
  }

  return (
    <div className="space-y-4" data-profile-field="emergencyContacts">
      <div className="space-y-3">
        {contacts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#C7D8CC] bg-[#F7FAF8] px-4 py-3 text-sm text-[#71877D]">
            No emergency contacts yet. Add the person first responders should call.
          </p>
        ) : (
          contacts.map((contact, index) => (
            <div
              key={`${contact.name}-${index}`}
              className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border bg-white p-4 ${
                editingIndex === index ? 'border-[#108135] ring-2 ring-[#108135]/15' : 'border-[#DCE8E0]'
              }`}
            >
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#20362C]">
                  {contact.name}
                  {contact.relationship ? <span className="font-normal text-[#5C6D5F]"> ({contact.relationship})</span> : null}
                  {index === 0 ? (
                    <span className="ml-2 rounded-full bg-[#EBF4EE] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-[#2F5A3E]">
                      Primary
                    </span>
                  ) : null}
                </p>
                <p className="mt-1 text-sm text-[#5C6D5F]">{contact.phone ? contact.phone : 'No phone number'}</p>
                {contact.showOnTag === false ? (
                  <p className="mt-1 text-xs text-[#8A6D3B]">Hidden from the LunaTag</p>
                ) : null}
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => startEditing(index)}
                  className="rounded-lg border border-[#B8D9C2] px-3 py-2 text-sm font-semibold text-[#08712F] transition hover:bg-[#F1F8F3] disabled:opacity-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => removeContact(index)}
                  className="rounded-lg border border-[#C45C4A]/40 px-3 py-2 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FDF0F2] disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      <div className="rounded-xl border border-[#DCE8E0] bg-[#F7FAF8] p-4">
        <p className="text-sm font-semibold text-[#20362C]">{isEditing ? 'Edit contact' : 'Add a contact'}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C6D5F]" htmlFor="ecDraftName">
              Name
            </label>
            <input
              id="ecDraftName"
              value={draft.name}
              disabled={disabled || atCapacity}
              onChange={(event) => {
                setDraft((current) => ({ ...current, name: event.target.value }));
                if (draftError) setDraftError(null);
              }}
              className={fieldClass}
              placeholder="e.g. Marcus Watkins"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C6D5F]" htmlFor="ecDraftPhone">
              Phone
            </label>
            <input
              id="ecDraftPhone"
              type="tel"
              value={draft.phone}
              disabled={disabled || atCapacity}
              onChange={(event) => setDraft((current) => ({ ...current, phone: event.target.value }))}
              className={fieldClass}
              placeholder="e.g. (315) 555-8795"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-[#5C6D5F]" htmlFor="ecDraftRelationship">
              Relationship
            </label>
            <input
              id="ecDraftRelationship"
              value={draft.relationship}
              disabled={disabled || atCapacity}
              onChange={(event) => setDraft((current) => ({ ...current, relationship: event.target.value }))}
              className={fieldClass}
              placeholder="e.g. Nephew"
            />
          </div>
        </div>

        {draftError ? (
          <p className="mt-2 text-sm text-[#9B4336]" role="alert">
            {draftError}
          </p>
        ) : null}
        {atCapacity ? (
          <p className="mt-2 text-sm text-[#5C6D5F]">
            You have saved the maximum of {max} emergency contacts. Delete one to add another.
          </p>
        ) : null}

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={disabled || atCapacity}
            onClick={commitDraft}
            className="rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:opacity-50"
          >
            {isEditing ? 'Save contact' : 'Add contact'}
          </button>
          {isEditing ? (
            <button
              type="button"
              onClick={cancelEditing}
              className="rounded-lg border border-[#C7D8CC] px-4 py-2.5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-white"
            >
              Cancel
            </button>
          ) : null}
        </div>

        <p className="mt-3 text-xs text-[#789086]">
          Contacts are saved when you save the profile. Choose which ones appear on the LunaTag from the LunaTag page.
        </p>
      </div>

      {error ? (
        <p className="text-sm text-[#9B4336]" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** The profile's three primary contact columns plus the stored extras, as one list. */
export function combineEmergencyContacts(
  primary: { name: string; phone: string; relationship: string },
  additional: CareProfileEmergencyContact[],
): CareProfileEmergencyContact[] {
  const hasPrimary = Boolean(primary.name.trim() || primary.phone.trim());
  const first: CareProfileEmergencyContact[] = hasPrimary
    ? [{ name: primary.name, phone: primary.phone, relationship: primary.relationship || null }]
    : [];
  return [...first, ...additional];
}

/** The inverse: the first contact goes into the columns, the rest into the JSON list. */
export function splitEmergencyContacts(contacts: CareProfileEmergencyContact[]) {
  const [first, ...rest] = contacts;
  return {
    emergencyContactName: first?.name ?? '',
    emergencyContactPhone: first?.phone ?? '',
    emergencyContactRelationship: first?.relationship ?? '',
    additionalEmergencyContacts: rest.map((contact) => ({
      name: contact.name,
      phone: contact.phone,
      relationship: contact.relationship ?? '',
      showOnTag: contact.showOnTag !== false,
    })),
  };
}
