'use client';

import Link from 'next/link';
import { useEffect, useId, useMemo, useState } from 'react';
import { circleRoutes } from '@/lib/routes';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import type { AppointmentAssignee } from '@/types/appointments';

type Props = {
  profileId: string;
  /** The chosen membership id, or an empty string for nobody. */
  value: string;
  /** What the saved appointment points at, for the case where it is no longer selectable. */
  assigned?: AppointmentAssignee | null;
  onChange: (memberId: string) => void;
  disabled?: boolean;
  labelClassName: string;
  inputClassName: string;
};

/**
 * Who in the care circle is taking this appointment.
 *
 * Replaces the old "Contact" dropdown, which attached the clinic. Useful for phoning ahead
 * and no answer at all to the question a family asks about an appointment, which is who is
 * going — that was being settled in messages and then forgotten.
 *
 * A type-in rather than a select. A select is fine for three names and unusable for twenty,
 * and typing two letters of somebody's name is how anyone looks for a person they already
 * know is in the list.
 */
export function AssignCareCircleField({
  profileId,
  value,
  assigned,
  onChange,
  disabled,
  labelClassName,
  inputClassName,
}: Props) {
  const generatedId = useId();
  const listboxId = `${generatedId}-circle`;
  const { data: members, isLoading, isError } = useGetCircleMembersQuery(profileId, { skip: !profileId });

  const rows = useMemo(() => {
    const mapped = (members ?? [])
      // Pending invitations are not assignable: being asked to join a circle is not the same
      // as being able to take somebody to an appointment. The server refuses them too.
      .filter((member) => member.status === 'active')
      .map((member) => ({
        id: member.id,
        name: member.fullName?.trim() || member.email,
        detail: member.roleName?.trim() || member.email,
      }));

    // Somebody since removed from the circle is no longer in the list. Dropping them
    // silently would show an empty field for an appointment that is in fact assigned, then
    // quietly unassign it on the next save.
    if (value && assigned && !mapped.some((row) => row.id === value)) {
      mapped.unshift({ id: value, name: assigned.name, detail: 'no longer in this care circle' });
    }

    return mapped;
  }, [assigned, members, value]);

  const selected = rows.find((row) => row.id === value) ?? null;
  const [query, setQuery] = useState(selected?.name ?? '');
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  // Follows the selection when the form reloads its state after a save, and clears the box
  // when the appointment moves to a profile whose circle this person is not in.
  useEffect(() => {
    setQuery(selected?.name ?? '');
  }, [selected?.name]);

  const trimmed = query.trim().toLowerCase();
  const matches = selected && query === selected.name
    ? rows
    : rows.filter((row) => row.name.toLowerCase().includes(trimmed) || row.detail.toLowerCase().includes(trimmed));

  function select(row: { id: string; name: string }) {
    onChange(row.id);
    setQuery(row.name);
    setOpen(false);
    setHighlightedIndex(-1);
  }

  function clear() {
    onChange('');
    setQuery('');
    setHighlightedIndex(-1);
  }

  return (
    <div>
      <label className={labelClassName} htmlFor={`${generatedId}-input`}>
        Assign care circle
      </label>
      <div className="relative">
        <input
          id={`${generatedId}-input`}
          type="text"
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={listboxId}
          aria-activedescendant={highlightedIndex >= 0 ? `${listboxId}-${highlightedIndex}` : undefined}
          disabled={disabled || isLoading}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            // Typing over a chosen name means that choice no longer stands; leaving the id
            // behind would save somebody the field is no longer showing.
            if (value) onChange('');
            setOpen(true);
            setHighlightedIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 120)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              setOpen(false);
              return;
            }
            if (!open || matches.length === 0) return;
            if (event.key === 'ArrowDown') {
              event.preventDefault();
              setHighlightedIndex((current) => (current + 1) % matches.length);
            } else if (event.key === 'ArrowUp') {
              event.preventDefault();
              setHighlightedIndex((current) => (current <= 0 ? matches.length - 1 : current - 1));
            } else if (event.key === 'Enter' && highlightedIndex >= 0) {
              event.preventDefault();
              select(matches[highlightedIndex]);
            }
          }}
          className={inputClassName}
          placeholder={isLoading ? 'Loading care circle...' : 'Start typing a name'}
        />
        {value ? (
          <button
            type="button"
            onClick={clear}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md px-2 py-1 text-xs font-semibold text-[#789087] transition hover:bg-[#F1F6F2] hover:text-[#1A2E22]"
          >
            Clear
          </button>
        ) : null}

        {open ? (
          <div id={listboxId} role="listbox" className="absolute z-30 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-[#DDE7E1] bg-white p-1 shadow-xl">
            {rows.length === 0 ? (
              <p className="px-3 py-2 text-sm text-[#8A9A8D]">Nobody has joined this care circle yet.</p>
            ) : matches.length === 0 ? (
              <p className="px-3 py-2 text-sm text-[#8A9A8D]">No one in the care circle matches that.</p>
            ) : (
              matches.map((row, index) => (
                <button
                  id={`${listboxId}-${index}`}
                  key={row.id}
                  type="button"
                  role="option"
                  aria-selected={row.id === value}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => select(row)}
                  className={`w-full rounded-lg px-3 py-2 text-left text-sm ${
                    index === highlightedIndex ? 'bg-[#EBF4EE] text-[#1A2E22]' : 'text-[#1A2E22] hover:bg-[#F7FBF8]'
                  }`}
                >
                  <span className="block font-medium">{row.name}</span>
                  <span className="block text-xs text-[#789087]">{row.detail}</span>
                </button>
              ))
            )}
          </div>
        ) : null}
      </div>

      {isError ? (
        <p className="mt-1 text-xs text-[#b85a2c]">The care circle could not be loaded. You can still save the appointment without assigning it.</p>
      ) : !isLoading && rows.length === 0 ? (
        <p className="mt-1 text-xs text-[#789087]">
          Nobody has joined this care circle yet.{' '}
          <Link href={`${circleRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="font-semibold text-[#108135] underline">
            Invite someone
          </Link>
          .
        </p>
      ) : (
        <p className="mt-1 text-xs text-[#789087]">Who is taking them to this appointment.</p>
      )}
    </div>
  );
}
