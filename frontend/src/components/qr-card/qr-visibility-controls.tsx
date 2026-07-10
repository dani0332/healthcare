'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { QR_VISIBILITY_LABELS, normalizeQrVisibility } from '@/lib/qr-card';
import { getApiErrorMessage } from '@/lib/api-client';
import { useUpdateQrVisibilityMutation } from '@/store/api/qrApi';
import type { QrVisibility } from '@/types/qr';

type QrVisibilityControlsProps = {
  profileId: string;
  initialVisibility: QrVisibility;
  onVisibilityChange?: (visibility: QrVisibility) => void;
};

const FIELD_GROUPS: { label: string; fields: (keyof QrVisibility)[] }[] = [
  {
    label: 'Identity',
    fields: ['show_age', 'show_date_of_birth', 'show_blood_type'],
  },
  {
    label: 'Medical',
    fields: ['show_medical_conditions', 'show_allergies', 'show_medications', 'show_medical_directives', 'show_primary_care_doctor'],
  },
  {
    label: 'Emergency details',
    fields: ['show_preferred_hospital', 'show_preferred_language', 'show_additional_emergency_contacts'],
  },
  {
    label: 'Other',
    fields: ['show_insurance', 'show_pinned_notes'],
  },
];

const COMBINED_FIELDS: { label: string; group: string; fields: (keyof QrVisibility)[] }[] = [
  {
    label: 'Emergency contact',
    group: 'Emergency contact',
    fields: ['show_emergency_contact_name', 'show_emergency_contact_phone'],
  },
];

const VISIBLE_FIELD_ROWS = [
  ...FIELD_GROUPS.flatMap((group) => group.fields.map((field) => ({ type: 'single' as const, field }))),
  ...COMBINED_FIELDS.map((combined) => ({ type: 'combined' as const, fields: combined.fields })),
];

function countVisibleFieldRows(visibility: QrVisibility) {
  return VISIBLE_FIELD_ROWS.filter((row) => {
    if (row.type === 'single') {
      return Boolean(visibility[row.field]);
    }

    return row.fields.some((field) => Boolean(visibility[field]));
  }).length;
}

export function QrVisibilityControls({ profileId, initialVisibility, onVisibilityChange }: QrVisibilityControlsProps) {
  const [open, setOpen] = useState(true);
  const [visibility, setVisibility] = useState<QrVisibility>(() => normalizeQrVisibility(initialVisibility));
  const [updateVisibility] = useUpdateQrVisibilityMutation();
  const [isPending, startTransition] = useTransition();
  const prevProfileId = useRef(profileId);
  const initialVisibilityFingerprint = useMemo(
    () => JSON.stringify(normalizeQrVisibility(initialVisibility)),
    [initialVisibility],
  );

  useEffect(() => {
    if (prevProfileId.current !== profileId) {
      prevProfileId.current = profileId;
    }

    setVisibility(normalizeQrVisibility(initialVisibility));
  }, [initialVisibilityFingerprint, profileId]);

  const activeCount = countVisibleFieldRows(visibility);
  const totalCount = VISIBLE_FIELD_ROWS.length;
  const inactiveCount = totalCount - activeCount;

  function persistVisibility(nextVisibility: QrVisibility, previousVisibility: QrVisibility) {
    setVisibility(nextVisibility);
    onVisibilityChange?.(nextVisibility);

    startTransition(async () => {
      try {
        const savedVisibility = await updateVisibility({ profileId, data: nextVisibility }).unwrap();
        const normalizedSavedVisibility = normalizeQrVisibility(savedVisibility);
        setVisibility(normalizedSavedVisibility);
        onVisibilityChange?.(normalizedSavedVisibility);
      } catch (error) {
        setVisibility(previousVisibility);
        onVisibilityChange?.(previousVisibility);
        toast.error(getApiErrorMessage(error, 'We could not update these visibility settings.'));
      }
    });
  }

  function toggle(field: keyof QrVisibility) {
    const previousVisibility = normalizeQrVisibility(visibility);
    const nextVisibility = normalizeQrVisibility({ ...previousVisibility, [field]: !previousVisibility[field] });
    persistVisibility(nextVisibility, previousVisibility);
  }

  function toggleCombined(fields: (keyof QrVisibility)[]) {
    const previousVisibility = normalizeQrVisibility(visibility);
    const nextState = !fields.every((field) => previousVisibility[field]);
    const nextVisibility = {
      ...previousVisibility,
      ...Object.fromEntries(fields.map((field) => [field, nextState])),
    } as QrVisibility;

    persistVisibility(nextVisibility, previousVisibility);
  }

  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <button type="button" onClick={() => setOpen((value) => !value)} className="flex w-full items-center justify-between px-5 py-4 text-left">
        <div>
          <p className="text-sm font-semibold text-[#1A2E22]">Customize what&apos;s visible</p>
          <p className="mt-0.5 text-xs text-[#8A9A8D]">
            {activeCount} active / {inactiveCount} inactive · {totalCount} total fields
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isPending ? <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#3B6B4E]/40 border-t-[#3B6B4E]" /> : null}
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className={`text-[#8A9A8D] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          >
            <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
      </button>

      {open ? (
        <div className="border-t border-[#E8E0D8] px-5 pb-5 pt-4">
          <p className="mb-4 text-xs text-[#8A9A8D]">
            <span className="font-semibold text-[#1A2E22]">Full name</span> is always visible and cannot be hidden.
          </p>

          <div className="space-y-5">
            {FIELD_GROUPS.map((group, groupIndex) => (
              <div key={group.label}>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#315C42]">{group.label}</p>
                <div className="space-y-3">
                  {group.fields.map((field) => (
                    <div key={field} className="flex items-center justify-between gap-4">
                      <p className="text-sm text-[#1A2E22]">{QR_VISIBILITY_LABELS[field]}</p>
                      <button
                        type="button"
                        role="switch"
                        aria-label={QR_VISIBILITY_LABELS[field]}
                        aria-checked={visibility[field]}
                        disabled={isPending}
                        onClick={() => toggle(field)}
                        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#3B6B4E] focus:ring-offset-2 disabled:opacity-60 ${
                          visibility[field] ? 'bg-[#3B6B4E]' : 'bg-[#E8E0D8]'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                            visibility[field] ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  ))}
                </div>

                {groupIndex === 1 ? (
                  <div className="mt-5">
                    {COMBINED_FIELDS.map((combined) => {
                      const allEnabled = combined.fields.every((field) => visibility[field]);
                      return (
                        <div key={combined.label}>
                          <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.15em] text-[#315C42]">{combined.group}</p>
                          <div className="flex items-center justify-between gap-4">
                            <p className="text-sm text-[#1A2E22]">{combined.label}</p>
                            <button
                              type="button"
                              role="switch"
                              aria-label={combined.label}
                              aria-checked={allEnabled}
                              disabled={isPending}
                              onClick={() => toggleCombined(combined.fields)}
                              className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[#3B6B4E] focus:ring-offset-2 disabled:opacity-60 ${
                                allEnabled ? 'bg-[#3B6B4E]' : 'bg-[#E8E0D8]'
                              }`}
                            >
                              <span
                                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition duration-200 ${
                                  allEnabled ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
