'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { toast } from 'sonner';
import { calculateAge, formatQrDate, normalizeQrVisibility } from '@/lib/qr-card';
import { getApiErrorMessage } from '@/lib/api-client';
import { useUpdateQrSettingsMutation, useUpdateQrVisibilityMutation } from '@/store/api/qrApi';
import type { QrCardRecord, QrEmergencyContact, QrVisibility } from '@/types/qr';

type QrCardNewLayoutProps = {
  qrCard: QrCardRecord;
  qrUrl: string;
  lastUpdated: string | null;
  canEdit: boolean;
  isRegenerating: boolean;
  onRegenerate: () => void;
  onPreviewCard: () => void;
};


const VISIBILITY_GROUPS: { label: string; fields: (keyof QrVisibility)[]; combined?: boolean; contacts?: boolean }[] = [
  { label: 'Identity', fields: ['show_age', 'show_date_of_birth', 'show_blood_type'] },
  {
    label: 'Medical',
    fields: ['show_medical_conditions', 'show_allergies', 'show_medications', 'show_medical_directives', 'show_primary_care_doctor'],
  },
  // Emergency contacts are listed one switch per contact, by name, rather than as fields --
  // see EmergencyContactSwitches. "Enabling or disabling an emergency contact does not work"
  // was one switch covering all of the extra contacts at once, defaulting to off.
  { label: 'Emergency contacts', fields: [], contacts: true },
  { label: 'Emergency details', fields: ['show_preferred_hospital', 'show_preferred_language'] },
  { label: 'Other', fields: ['show_insurance', 'show_pinned_notes'] },
];

const VISIBILITY_LABELS: Record<keyof QrVisibility, string> = {
  show_age: 'Age',
  show_date_of_birth: 'Date of birth',
  show_blood_type: 'Blood type',
  show_medical_conditions: 'Medical conditions',
  show_allergies: 'Allergies',
  show_medications: 'Current medications',
  show_medical_directives: 'Medical directive',
  show_prescribing_doctors: 'Prescribing doctors',
  show_pharmacy: 'Pharmacy',
  show_emergency_contact_name: 'Emergency contacts',
  show_emergency_contact_phone: 'Emergency contacts',
  show_primary_care_doctor: 'Primary care doctor',
  show_insurance: 'Insurance information',
  show_pinned_notes: 'Pinned notes',
  show_preferred_hospital: 'Preferred hospital',
  show_preferred_language: 'Preferred language',
  show_additional_emergency_contacts: 'Additional emergency contacts',
};

function StaticMarker() {
  return <strong className="font-bold text-[#108135]">Static</strong>;
}

function StaticValue({ children }: { children: ReactNode }) {
  return <>{children} <StaticMarker /></>;
}

function SectionIcon({ type }: { type: 'alert' | 'pill' | 'phone' }) {
  const paths = {
    alert: <path d="M12 3 2.8 20h18.4L12 3Zm0 6v5m0 3h.01" strokeLinecap="round" strokeLinejoin="round" />,
    pill: <path d="m8.5 15.5 7-7a3.54 3.54 0 0 0-5-5l-7 7a3.54 3.54 0 0 0 5 5Zm-5-5 5 5" strokeLinecap="round" strokeLinejoin="round" />,
    phone: <path d="M6.5 3.5 9 3l2 5-2 1.5a14 14 0 0 0 5 5L15.5 13l5 2 .5 2.5a2 2 0 0 1-2 2C10.7 19.5 4.5 13.3 4.5 5.5a2 2 0 0 1 2-2Z" strokeLinecap="round" strokeLinejoin="round" />,
  };

  return (
    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EBF6EE] text-[#108135]">
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        {paths[type]}
      </svg>
    </span>
  );
}

/** Up to two initials from a name. "David Johnson" gives DJ. */
function initialsFor(name: string) {
  const letters = name
    .split(/\s+/)
    .map((part) => part.trim()[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('');
  return letters.toUpperCase() || '?';
}

/**
 * The care recipient's picture, or their initials.
 *
 * This was a hardcoded "NC" over every profile, so the LunaTag page showed the same two
 * letters whoever it was about. The photo is read from the profile on each load, so
 * replacing the picture shows here with nothing to clear; the initials are the fallback for
 * a profile that has none, rather than a placeholder standing in for a real one.
 */
function ProfileAvatar({ name, photoUrl }: { name: string; photoUrl: string | null }) {
  return (
    <div className="flex shrink-0 flex-col items-center">
      {photoUrl ? (
        <img src={photoUrl} alt={name} className="h-14 w-14 rounded-full object-cover" />
      ) : (
        <div
          className="flex h-14 w-14 items-center justify-center rounded-full bg-[#E8F3EB] text-lg font-semibold text-[#108135]"
          aria-label={name}
        >
          {initialsFor(name)}
        </div>
      )}
    </div>
  );
}

/** The stored enum spelled for a reader. Null when not recorded or withheld. */
function genderLabel(gender: string | null) {
  if (!gender || gender === 'prefer_not_to_say' || gender === 'unknown') return null;
  return gender.replaceAll('_', ' ').replace(/^./, (letter) => letter.toUpperCase());
}

/**
 * A count or summary pill.
 *
 * It used to append the word "Static" to whatever it was given, so "3 listed" rendered as
 * "3 listed Static" — the counts beside allergies and medications are read from the record
 * and always were.
 */
function DesignStatus({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-[#E8F3EB] px-2.5 py-1 text-xs font-semibold text-[#108135]">
      {children}
    </span>
  );
}

function VisibilitySwitch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-[#E7EEE9] px-5 py-3 last:border-b-0">
      <span className="text-sm text-[#263A30]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-label={label}
        aria-checked={checked}
        disabled={disabled}
        onClick={onChange}
        className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#108135]/30 disabled:opacity-60 ${checked ? 'bg-[#108135]' : 'bg-[#DDE7E1]'}`}
      >
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${checked ? 'translate-x-4' : 'translate-x-0.5'}`} />
      </button>
    </div>
  );
}

function NewVisibilityPanel({ qrCard, initialVisibility }: { qrCard: QrCardRecord; initialVisibility: QrVisibility }) {
  const profileId = qrCard.profile_id;
  const [open, setOpen] = useState(true);
  const [visibility, setVisibility] = useState(() => normalizeQrVisibility(initialVisibility));
  const [updateVisibility, { isLoading }] = useUpdateQrVisibilityMutation();
  const [updateSettings, { isLoading: isSavingContacts }] = useUpdateQrSettingsMutation();

  /**
   * The extra contacts, each with its own switch.
   *
   * These live on the care profile rather than in the visibility row, so saving them goes
   * through the settings endpoint. The profile-wide switch follows them: it is on whenever
   * any contact is.
   */
  const storedContacts = qrCard.emergency_preferences.emergency_contacts;
  const [contacts, setContacts] = useState<QrEmergencyContact[]>(() => storedContacts);
  const contactsFingerprint = useMemo(() => JSON.stringify(storedContacts), [storedContacts]);

  const hasPrimaryContact = Boolean(qrCard.profile.emergency_contact_name || qrCard.profile.emergency_contact_phone);
  const primaryLabel = qrCard.profile.emergency_contact_name
    ? `${qrCard.profile.emergency_contact_name}${qrCard.profile.emergency_contact_relationship ? ` (${qrCard.profile.emergency_contact_relationship})` : ''}`
    : 'Emergency contact';

  const initialFingerprint = useMemo(() => JSON.stringify(normalizeQrVisibility(initialVisibility)), [initialVisibility]);
  const activeCount = useMemo(
    () => VISIBILITY_GROUPS.reduce((count, group) => {
      if (group.contacts) {
        const primary = hasPrimaryContact && visibility.show_emergency_contact_name && visibility.show_emergency_contact_phone ? 1 : 0;
        return count + primary + contacts.filter((contact) => contact.show_on_tag !== false).length;
      }

      if (group.combined) {
        return count + (group.fields.every((field) => visibility[field]) ? 1 : 0);
      }

      return count + group.fields.filter((field) => visibility[field]).length;
    }, 0),
    [contacts, hasPrimaryContact, visibility],
  );
  const totalFields = useMemo(
    () =>
      VISIBILITY_GROUPS.reduce((count, group) => {
        if (group.contacts) return count + (hasPrimaryContact ? 1 : 0) + contacts.length;
        if (group.combined) return count + 1;
        return count + group.fields.length;
      }, 0),
    [contacts.length, hasPrimaryContact],
  );

  useEffect(() => {
    setVisibility(normalizeQrVisibility(initialVisibility));
  }, [initialFingerprint, profileId]);

  useEffect(() => {
    setContacts(storedContacts);
    // `storedContacts` is a new array on every parent render; the fingerprint is what
    // actually changes when the saved contacts do.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contactsFingerprint, profileId]);

  function toggle(field: keyof QrVisibility) {
    setVisibility((current) => ({ ...current, [field]: !current[field] }));
  }

  function togglePrimaryContact() {
    setVisibility((current) => {
      const nextValue = !(current.show_emergency_contact_name && current.show_emergency_contact_phone);
      return { ...current, show_emergency_contact_name: nextValue, show_emergency_contact_phone: nextValue };
    });
  }

  function toggleContact(index: number) {
    setContacts((current) =>
      current.map((contact, itemIndex) =>
        itemIndex === index ? { ...contact, show_on_tag: contact.show_on_tag === false } : contact,
      ),
    );
  }

  async function savePreferences() {
    try {
      if (JSON.stringify(contacts) !== contactsFingerprint) {
        await updateSettings({
          profileId,
          data: { ...qrCard.emergency_preferences, emergency_contacts: contacts },
        }).unwrap();
      }

      const saved = await updateVisibility({
        profileId,
        data: {
          ...visibility,
          // The profile-wide switch follows the per-contact ones, so a contact switched on
          // is never held back by a master switch the owner cannot see.
          show_additional_emergency_contacts: contacts.some((contact) => contact.show_on_tag !== false),
        },
      }).unwrap();
      setVisibility(normalizeQrVisibility(saved));
      toast.success('Visibility preferences saved.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not save visibility preferences.'));
    }
  }

  const busy = isLoading || isSavingContacts;

  return (
    <section className="overflow-hidden rounded-2xl border border-[#DDE7E1] bg-white">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-start justify-between gap-4 bg-[#FBFDFC] px-5 py-5 text-left">
        <span>
          <span className="block text-base font-semibold text-[#1F3328]">Customize what&apos;s visible</span>
          <span className="mt-1 block text-xs leading-5 text-[#789087]">{activeCount} active / {totalFields - activeCount} inactive · {totalFields} total fields</span>
        </span>
        <svg className={`mt-1 h-4 w-4 shrink-0 text-[#263A30] transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>

      {open ? (
        <div>
          {VISIBILITY_GROUPS.map((group) => (
            <div key={group.label}>
              <div className="bg-[#F4F6F5] px-5 py-3 text-base font-semibold text-[#263A30]">{group.label}</div>
              {group.contacts ? (
                <>
                  {hasPrimaryContact ? (
                    <VisibilitySwitch
                      label={primaryLabel}
                      checked={visibility.show_emergency_contact_name && visibility.show_emergency_contact_phone}
                      disabled={busy}
                      onChange={togglePrimaryContact}
                    />
                  ) : null}
                  {contacts.map((contact, index) => (
                    <VisibilitySwitch
                      key={`${contact.name}-${index}`}
                      label={`${contact.name}${contact.relationship ? ` (${contact.relationship})` : ''}`}
                      checked={contact.show_on_tag !== false}
                      disabled={busy}
                      onChange={() => toggleContact(index)}
                    />
                  ))}
                  {!hasPrimaryContact && contacts.length === 0 ? (
                    <p className="border-b border-[#E7EEE9] px-5 py-3 text-sm text-[#789087]">
                      No emergency contacts on this profile yet. Add them on the care profile.
                    </p>
                  ) : null}
                </>
              ) : group.combined ? (
                <VisibilitySwitch label="Emergency contacts" checked={visibility.show_emergency_contact_name && visibility.show_emergency_contact_phone} disabled={busy} onChange={togglePrimaryContact} />
              ) : group.fields.map((field) => (
                <VisibilitySwitch key={field} label={VISIBILITY_LABELS[field]} checked={visibility[field]} disabled={busy} onChange={() => toggle(field)} />
              ))}
            </div>
          ))}
          <button type="button" onClick={savePreferences} disabled={busy} className="flex w-full items-center justify-center gap-2 bg-[#108135] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0B6E2D] disabled:opacity-60">
            {busy ? 'Saving...' : 'Save Preferences'}
          </button>
        </div>
      ) : null}
    </section>
  );
}

function IdentityCard({ qrCard, visibility }: { qrCard: QrCardRecord; visibility: QrVisibility }) {
  const age = qrCard.profile.age ?? calculateAge(qrCard.profile.date_of_birth);
  // A missing field says it is missing. It used to fall back to "56 Years", "October 8,
  // 1966" and "O+" — invented identity and, in the case of a blood type, invented clinical
  // information on a card meant for an emergency. A small "Static" label beside it is not
  // enough of a correction for that.
  const notRecorded = <span className="text-[#9AA9A2]">Not recorded</span>;
  const fields = [
    visibility.show_age ? ['Age', age !== null ? `${age} Years` : notRecorded] : null,
    visibility.show_date_of_birth
      ? ['Date of birth', qrCard.profile.date_of_birth ? formatQrDate(qrCard.profile.date_of_birth) : notRecorded]
      : null,
    visibility.show_blood_type ? ['Blood type', qrCard.profile.blood_type ?? notRecorded] : null,
  ].filter(Boolean) as [string, ReactNode][];

  return (
    <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
      <div className="flex items-center justify-between gap-3 border-b border-[#E7EEE9] pb-3">
        <h2 className="text-base font-semibold text-[#263A30]">Identity</h2>
      </div>
      <div className="divide-y divide-[#E7EEE9]">
        {fields.map(([label, value]) => (
          <div key={label} className="flex items-center justify-between gap-4 py-3 text-sm">
            <span className="text-[#43584B]">{label}</span>
            <span className="text-right font-semibold text-[#263A30]">{value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function NewPreviewCards({ qrCard, visibility }: { qrCard: QrCardRecord; visibility: QrVisibility }) {
  const allergies = qrCard.profile.allergies.filter(Boolean);
  const medications = qrCard.medications;
  const preferredHospital = [qrCard.emergency_preferences.preferred_hospital_name, qrCard.emergency_preferences.preferred_hospital_location]
    .filter(Boolean)
    .join(' · ');
  // "Nick Cannon" was the placeholder a nameless profile fell back to, which reads as a real
  // care recipient. A profile with no name says so instead.
  const displayName = qrCard.profile.full_name.trim() || 'Care recipient';
  const isNameStatic = !qrCard.profile.full_name.trim();
  // Age and gender, each included only when the profile records it and the owner has chosen
  // to show it. Previously a fixed "56" and a male symbol regardless of either.
  const summaryLine = [
    visibility.show_age && qrCard.profile.age !== null ? `Age ${qrCard.profile.age}` : null,
    genderLabel(qrCard.profile.gender),
  ]
    .filter(Boolean)
    .join(' · ');
  const primaryContact =
    (visibility.show_emergency_contact_name && qrCard.profile.emergency_contact_name) || (visibility.show_emergency_contact_phone && qrCard.profile.emergency_contact_phone)
      ? {
          name: visibility.show_emergency_contact_name ? qrCard.profile.emergency_contact_name : null,
          phone: visibility.show_emergency_contact_phone ? qrCard.profile.emergency_contact_phone : null,
          relationship: qrCard.profile.emergency_contact_relationship,
        }
      : null;
  // The same two gates the public tag applies: the profile-wide switch and the contact's own.
  const extraContacts = visibility.show_additional_emergency_contacts
    ? qrCard.emergency_preferences.emergency_contacts.filter((contact) => contact.show_on_tag !== false)
    : [];
  const contacts = [primaryContact, ...extraContacts].filter(Boolean) as { name: string | null; phone: string | null; relationship: string | null }[];
  /**
   * No invented contacts.
   *
   * An empty list used to render "Maria Cannon · Spouse · (555) 012-3456" and a second
   * fabricated son, marked "Static" in small green text beside them. On a card whose whole
   * purpose is to be read in an emergency, that is a number somebody might actually dial.
   * An empty list now says it is empty.
   */
  const displayContacts = contacts;

  return (
    <div className="space-y-5">
      {/* The "Welcome, caregiver" card that sat here repeated the photo, name, age and
          gender already shown on the LunaTag card directly above it — the same person's
          details twice on one screen. */}

      <div className="grid gap-5 lg:grid-cols-2">
        <IdentityCard qrCard={qrCard} visibility={visibility} />

        {visibility.show_allergies ? (
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#E7EEE9] pb-3">
              <div className="flex items-center gap-3"><SectionIcon type="alert" /><h2 className="text-base font-semibold text-[#263A30]">Allergies</h2></div>
              <DesignStatus>{allergies.length ? `${allergies.length} listed` : 'No allergies listed'}</DesignStatus>
            </div>
            {allergies.length ? <div className="mt-4 flex flex-wrap gap-2">{allergies.map((allergy) => <span key={allergy} className="rounded-md border border-[#E7EEE9] bg-[#FBFDFC] px-3 py-2 text-sm text-[#43584B]">{allergy}</span>)}</div> : <p className="mt-4 text-sm text-[#789087]">No known allergies recorded.</p>}
          </section>
        ) : null}

        {visibility.show_medications ? (
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#E7EEE9] pb-3">
              <div className="flex items-center gap-3"><SectionIcon type="pill" /><h2 className="text-base font-semibold text-[#263A30]">Active Medications</h2></div>
              <DesignStatus>{medications.length ? `${medications.length} active` : 'No active medications'}</DesignStatus>
            </div>
            {medications.length ? <div className="mt-4 space-y-2">{medications.map((medication) => <div key={`${medication.name}-${medication.dosage ?? ''}`} className="rounded-lg border border-[#E7EEE9] px-3 py-2 text-sm"><p className="font-semibold text-[#263A30]">{medication.name}</p><p className="text-[#789087]">{medication.dosage || 'Dosage not listed'} · {medication.frequency || 'Frequency not listed'}</p></div>)}</div> : <p className="mt-4 text-sm text-[#789087]">No medications currently listed.</p>}
          </section>
        ) : null}

        {visibility.show_emergency_contact_name || visibility.show_emergency_contact_phone || visibility.show_additional_emergency_contacts ? (
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <div className="flex items-center gap-3 border-b border-[#E7EEE9] pb-3"><SectionIcon type="phone" /><h2 className="text-base font-semibold text-[#263A30]">Emergency Contacts</h2></div>
            {displayContacts.length === 0 ? (
              <p className="py-4 text-sm text-[#789087]">
                No emergency contacts recorded yet. Add one on the care profile so it appears on this card.
              </p>
            ) : null}
            <div className="divide-y divide-[#E7EEE9]">
              {displayContacts.map((contact, index) => (
                <div key={`${contact.name ?? 'contact'}-${contact.phone ?? index}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div><p className="font-semibold text-[#263A30]">{contact.name || 'Name not listed'}</p><p className="text-sm text-[#789087]">{contact.relationship || 'Relationship not listed'} · {contact.phone || 'Phone not listed'}</p></div>
                  <span className="rounded-md bg-[#E8F3EB] px-2.5 py-1 text-xs text-[#108135]">{index === 0 ? 'Primary' : 'Secondary'}</span>
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {visibility.show_preferred_hospital ? (
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#E7EEE9] pb-3">
              <h2 className="text-base font-semibold text-[#263A30]">Preferred Hospital</h2>
            </div>
            {preferredHospital ? (
              <p className="mt-4 text-sm leading-6 text-[#43584B]">{preferredHospital}</p>
            ) : (
              <p className="mt-4 text-sm text-[#789087]">No preferred hospital recorded.</p>
            )}
          </section>
        ) : null}

        {visibility.show_pinned_notes ? (
          <section className="rounded-xl border border-[#DDE7E1] bg-white p-5">
            <div className="flex items-center justify-between gap-3 border-b border-[#E7EEE9] pb-3">
              <h2 className="text-base font-semibold text-[#263A30]">Pinned notes</h2>
            </div>
            {qrCard.profile.pinned_notes ? (
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-[#43584B]">{qrCard.profile.pinned_notes}</p>
            ) : (
              <p className="mt-4 text-sm text-[#789087]">No pinned notes recorded.</p>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

export function QrCardNewLayout({ qrCard, qrUrl, lastUpdated, canEdit, isRegenerating, onRegenerate, onPreviewCard }: QrCardNewLayoutProps) {
  const [visibility, setVisibility] = useState(() => normalizeQrVisibility(qrCard.visibility));
  // Age and gender as the profile records them, rather than a fixed "56" and a male symbol.
  const summaryLine = [
    qrCard.profile.age !== null ? `Age ${qrCard.profile.age}` : null,
    genderLabel(qrCard.profile.gender),
  ]
    .filter(Boolean)
    .join(' · ');

  useEffect(() => {
    setVisibility(normalizeQrVisibility(qrCard.visibility));
  }, [qrCard.profile_id, qrCard.visibility]);

  async function handleShare() {
    try {
      if (navigator.share) {
        await navigator.share({ title: `LunaTag™ for ${qrCard.elder_name}`, url: qrUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(qrUrl);
        toast.success('LunaTag™ link copied.');
      }
    } catch {
      // Sharing was cancelled or is unavailable; no error state is needed.
    }
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div><h1 className="page-title">LunaTag™</h1><p className="mt-2 text-base text-[#789087]">Your shareable emergency health card and profile.</p></div>
        {canEdit ? <button type="button" onClick={onRegenerate} disabled={isRegenerating} className="inline-flex h-12 items-center gap-2 rounded-lg border border-[#263A30] bg-white px-5 text-sm font-semibold text-[#108135] transition hover:bg-[#F3F8F4] disabled:opacity-60">↻ {isRegenerating ? 'Regenerating...' : 'Regenerate Code'}</button> : null}
      </div>

      <section className="rounded-xl border border-[#DDE7E1] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="text-xl font-semibold text-[#108135]">Your LunaTag™ Code</h2><p className="mt-1 text-sm text-[#789087]">Show or share this card in an emergency</p></div>
        </div>
        <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-center">
          <div className="flex h-40 w-40 shrink-0 items-center justify-center rounded-lg border border-[#DDE7E1] bg-[#FBFDFC] p-3"><QRCodeSVG value={qrUrl} size={132} includeMargin /></div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-3"><ProfileAvatar name={qrCard.elder_name} photoUrl={qrCard.profile.photo_url} /><div className="min-w-0"><h3 className="text-xl font-semibold text-[#1F3328]">{qrCard.elder_name}</h3>{summaryLine ? <p className="mt-1 text-sm text-[#789087]">{summaryLine}</p> : null}<div className="mt-2 flex flex-wrap items-center gap-2">{lastUpdated ? <span className="text-xs text-[#789087]">Last updated: {lastUpdated}</span> : null}</div></div></div>
            <div className="mt-5 flex flex-wrap gap-2"><button type="button" onClick={() => window.print()} className="inline-flex items-center gap-2 rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0B6E2D]">▣ Print QR card</button><button type="button" onClick={onPreviewCard} className="inline-flex items-center gap-2 rounded-lg border border-[#DDE7E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#263A30] hover:bg-[#F3F8F4]">◉ Preview card</button><button type="button" onClick={handleShare} className="inline-flex items-center gap-2 rounded-lg border border-[#DDE7E1] bg-white px-4 py-2.5 text-sm font-semibold text-[#263A30] hover:bg-[#F3F8F4]">↥ Share</button></div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <NewPreviewCards qrCard={{ ...qrCard, visibility }} visibility={visibility} />
        {canEdit ? <NewVisibilityPanel qrCard={qrCard} initialVisibility={visibility} /> : null}
      </div>
      <p className="pt-2 text-center text-xs text-[#789087]">For emergencies call 911 · Powered by Welluna</p>
    </section>
  );
}
