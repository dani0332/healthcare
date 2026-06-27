'use client';

import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useUpdateQrSettingsMutation } from '@/store/api/qrApi';
import type { QrEmergencyContact, QrEmergencyPreferences } from '@/types/qr';

const CONTACT_LIMIT = 5;
const LANGUAGE_OPTIONS = ['English', 'Spanish', 'Urdu', 'Arabic', 'Chinese', 'French', 'Hindi', 'Punjabi'];

type Props = {
  profileId: string;
  initialPreferences: QrEmergencyPreferences;
  onPreferencesChange?: (preferences: QrEmergencyPreferences) => void;
};

function emptyContact(): QrEmergencyContact {
  return { name: '', phone: '', relationship: '' };
}

function normalizePreferences(preferences: QrEmergencyPreferences): QrEmergencyPreferences {
  return {
    preferred_hospital_name: preferences.preferred_hospital_name ?? '',
    preferred_hospital_location: preferences.preferred_hospital_location ?? '',
    language: preferences.language ?? '',
    emergency_contacts: preferences.emergency_contacts.length ? preferences.emergency_contacts : [emptyContact()],
  };
}

function compactPreferences(preferences: QrEmergencyPreferences): QrEmergencyPreferences {
  return {
    preferred_hospital_name: preferences.preferred_hospital_name?.trim() || null,
    preferred_hospital_location: preferences.preferred_hospital_location?.trim() || null,
    language: preferences.language?.trim() || null,
    emergency_contacts: preferences.emergency_contacts
      .map((contact) => ({
        name: contact.name.trim(),
        phone: contact.phone.trim(),
        relationship: contact.relationship?.trim() || null,
      }))
      .filter((contact) => contact.name || contact.phone)
      .slice(0, CONTACT_LIMIT),
  };
}

export function QrEmergencySettings({ profileId, initialPreferences, onPreferencesChange }: Props) {
  const [preferences, setPreferences] = useState<QrEmergencyPreferences>(() => normalizePreferences(initialPreferences));
  const [updateQrSettings, updateState] = useUpdateQrSettingsMutation();

  useEffect(() => {
    setPreferences(normalizePreferences(initialPreferences));
  }, [initialPreferences]);

  function updateField<K extends keyof QrEmergencyPreferences>(field: K, value: QrEmergencyPreferences[K]) {
    setPreferences((current) => ({ ...current, [field]: value }));
  }

  function updateContact(index: number, field: keyof QrEmergencyContact, value: string) {
    setPreferences((current) => ({
      ...current,
      emergency_contacts: current.emergency_contacts.map((contact, contactIndex) =>
        contactIndex === index ? { ...contact, [field]: value } : contact,
      ),
    }));
  }

  function addContact() {
    setPreferences((current) => {
      if (current.emergency_contacts.length >= CONTACT_LIMIT) {
        return current;
      }

      return { ...current, emergency_contacts: [...current.emergency_contacts, emptyContact()] };
    });
  }

  function removeContact(index: number) {
    setPreferences((current) => {
      const nextContacts = current.emergency_contacts.filter((_, contactIndex) => contactIndex !== index);
      return { ...current, emergency_contacts: nextContacts.length ? nextContacts : [emptyContact()] };
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload = compactPreferences(preferences);

    try {
      const savedPreferences = await updateQrSettings({ profileId, data: payload }).unwrap();
      setPreferences(normalizePreferences(savedPreferences));
      onPreferencesChange?.(savedPreferences);
      toast.success('Emergency QR preferences saved.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not save the QR preferences.'));
    }
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
      <div className="mb-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7BAE8A]">Emergency details</p>
        <h2 className="mt-1 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium text-[#1A2E22]">Hospital, language, and contacts</h2>
        <p className="mt-1 text-sm leading-5 text-[#5C6D5F]">These details appear on the public emergency QR page for first responders.</p>
      </div>

      <div className="space-y-4">
        <label className="block">
          <span className="text-sm font-semibold text-[#1A2E22]">Preferred hospital name</span>
          <input
            value={preferences.preferred_hospital_name ?? ''}
            onChange={(event) => updateField('preferred_hospital_name', event.target.value)}
            placeholder="e.g. Memorial Hospital"
            className="mt-2 w-full rounded-xl border border-[#D7E5DA] bg-white px-4 py-3 text-sm text-[#1A2E22] shadow-sm outline-none transition focus:border-[#7BAE8A] focus:ring-4 focus:ring-[#7BAE8A]/15"
            maxLength={200}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#1A2E22]">Preferred hospital location</span>
          <input
            value={preferences.preferred_hospital_location ?? ''}
            onChange={(event) => updateField('preferred_hospital_location', event.target.value)}
            placeholder="e.g. 123 Main St, Austin, TX"
            className="mt-2 w-full rounded-xl border border-[#D7E5DA] bg-white px-4 py-3 text-sm text-[#1A2E22] shadow-sm outline-none transition focus:border-[#7BAE8A] focus:ring-4 focus:ring-[#7BAE8A]/15"
            maxLength={300}
          />
        </label>

        <label className="block">
          <span className="text-sm font-semibold text-[#1A2E22]">Language</span>
          <select
            value={preferences.language ?? ''}
            onChange={(event) => updateField('language', event.target.value)}
            className="mt-2 w-full rounded-xl border border-[#D7E5DA] bg-white px-4 py-3 text-sm text-[#1A2E22] shadow-sm outline-none transition focus:border-[#7BAE8A] focus:ring-4 focus:ring-[#7BAE8A]/15"
          >
            <option value="">Select preferred language</option>
            {LANGUAGE_OPTIONS.map((language) => (
              <option key={language} value={language}>
                {language}
              </option>
            ))}
          </select>
        </label>

        <div className="rounded-2xl border border-[#E8E0D8] bg-[#F9F6F2] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#1A2E22]">Additional emergency contacts</p>
              <p className="text-xs text-[#5C6D5F]">Add up to {CONTACT_LIMIT} contacts.</p>
            </div>
            <button
              type="button"
              onClick={addContact}
              disabled={preferences.emergency_contacts.length >= CONTACT_LIMIT}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#7BAE8A]/45 bg-white px-3 py-2 text-xs font-semibold text-[#45785A] transition hover:bg-[#EBF4EE] disabled:opacity-50"
            >
              <span aria-hidden>+</span>
              Add
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {preferences.emergency_contacts.map((contact, index) => (
              <div key={index} className="rounded-xl border border-[#E8E0D8] bg-white p-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    value={contact.name}
                    onChange={(event) => updateContact(index, 'name', event.target.value)}
                    placeholder="Contact name"
                    className="rounded-lg border border-[#D7E5DA] px-3 py-2.5 text-sm outline-none transition focus:border-[#7BAE8A] focus:ring-4 focus:ring-[#7BAE8A]/15"
                    maxLength={120}
                  />
                  <input
                    value={contact.phone}
                    onChange={(event) => updateContact(index, 'phone', event.target.value)}
                    placeholder="Phone number"
                    className="rounded-lg border border-[#D7E5DA] px-3 py-2.5 text-sm outline-none transition focus:border-[#7BAE8A] focus:ring-4 focus:ring-[#7BAE8A]/15"
                    maxLength={40}
                  />
                </div>
                <div className="mt-3 flex gap-3">
                  <input
                    value={contact.relationship ?? ''}
                    onChange={(event) => updateContact(index, 'relationship', event.target.value)}
                    placeholder="Relationship"
                    className="min-w-0 flex-1 rounded-lg border border-[#D7E5DA] px-3 py-2.5 text-sm outline-none transition focus:border-[#7BAE8A] focus:ring-4 focus:ring-[#7BAE8A]/15"
                    maxLength={80}
                  />
                  <button
                    type="button"
                    onClick={() => removeContact(index)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E8C7C0] bg-white text-[#9B4336] transition hover:bg-[#FDF4F2]"
                    aria-label="Remove emergency contact"
                  >
                    <span aria-hidden className="text-lg leading-none">
                      x
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <button
        type="submit"
        disabled={updateState.isLoading}
        className="mt-5 w-full rounded-lg bg-[#7BAE8A] px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#6A9E7A] disabled:opacity-60"
      >
        {updateState.isLoading ? 'Saving...' : 'Save emergency details'}
      </button>
    </form>
  );
}
