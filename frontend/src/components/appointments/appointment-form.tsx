'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { buildAppointmentTimestamp, getAppointmentErrorMessage, splitAppointmentTimestamp } from '@/lib/appointments';
import { appointmentRoutes } from '@/lib/routes';
import { useCreateAppointmentMutation, useUpdateAppointmentMutation } from '@/store/api/appointmentsApi';
import type { Appointment } from '@/types/appointments';
import { ThemedSelect } from '@/components/shared/themed-select';
import { SpecialtyCombobox } from './specialty-combobox';
import { AssignCareCircleField } from './assign-care-circle-field';

const fieldClass =
  'w-full rounded-xl border border-[#DCE8E0] bg-white px-4 py-3 text-sm leading-6 text-[#1A2E22] outline-none transition placeholder:text-[#789087] focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15';
const createFieldClass =
  'w-full rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 text-sm leading-6 text-[#1A2E22] outline-none placeholder:text-[#789087] transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15';


type AppointmentFormMode = 'create' | 'edit';

type AppointmentEditorState = {
  title: string;
  doctorName: string;
  /** The chosen care circle membership id, or empty for unassigned. */
  assignedMember: string;
  specialty: string;
  specialtyId: string | null;
  location: string;
  appointmentDate: string;
  appointmentTime: string;
  notes: string;
  /** Empty means a one-off appointment. */
  repeatFrequency: '' | 'daily' | 'weekly' | 'monthly';
  repeatInterval: string;
  repeatCount: string;
};

type Props = {
  mode: AppointmentFormMode;
  profileId: string;
  profileName?: string | null;
  appointment?: Appointment;
};

function buildInitialState(appointment?: Appointment): AppointmentEditorState {
  const split = splitAppointmentTimestamp(appointment?.appointmentDate);

  return {
    title: appointment?.title ?? '',
    doctorName: appointment?.doctorName ?? '',
    assignedMember: appointment?.assignedMemberId ?? '',
    specialty: appointment?.specialty ?? '',
    specialtyId: appointment?.specialtyId ?? null,
    location: appointment?.location ?? '',
    appointmentDate: split.date,
    appointmentTime: split.time,
    notes: appointment?.notes ?? '',
    repeatFrequency: '',
    repeatInterval: '1',
    repeatCount: '4',
  };
}

function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h3 className="font-display text-lg font-medium text-[#1A2E22]">{title}</h3>
      {description ? <p className="mt-1 text-sm leading-6 text-[#82958A]">{description}</p> : null}
    </div>
  );
}

export function AppointmentForm({ mode, profileId, profileName, appointment }: Props) {
  const router = useRouter();
  const [createAppointment, createState] = useCreateAppointmentMutation();
  const [updateAppointment, updateState] = useUpdateAppointmentMutation();
  const [state, setState] = useState<AppointmentEditorState>(() => buildInitialState(appointment));

  const busy = createState.isLoading || updateState.isLoading;
  const initialSnapshot = useMemo(() => JSON.stringify(buildInitialState(appointment)), [appointment]);
  const currentSnapshot = useMemo(() => JSON.stringify(state), [state]);
  const hasUnsavedChanges = mode === 'edit' ? initialSnapshot !== currentSnapshot : false;

  useEffect(() => {
    if (mode !== 'edit' || !hasUnsavedChanges || busy) {
      return;
    }

    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    const clickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      const sameOrigin = href.startsWith('/') || href.startsWith(window.location.origin);
      if (!sameOrigin) return;
      const confirmed = window.confirm('You have unsaved changes. Leave this page anyway?');
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('click', clickCapture, true);

    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('click', clickCapture, true);
    };
  }, [busy, hasUnsavedChanges, mode]);

  useEffect(() => {
    if (appointment) {
      setState(buildInitialState(appointment));
    }
  }, [appointment]);

  function setField<K extends keyof AppointmentEditorState>(key: K, value: AppointmentEditorState[K]) {
    setState((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedTitle = state.title.trim();
    if (!trimmedTitle) {
      toast.error('Please enter an appointment title.');
      return;
    }

    const appointmentTimestamp = buildAppointmentTimestamp(state.appointmentDate, state.appointmentTime);
    if (!appointmentTimestamp) {
      toast.error('Please provide a valid appointment date and time.');
      return;
    }

    const specialtyChanged = state.specialty.trim() !== (appointment?.specialty?.trim() ?? '');
    if (state.specialty.trim() && !state.specialtyId && (mode === 'create' || specialtyChanged)) {
      toast.error('Please select a specialty from the dropdown.');
      return;
    }

    const payload = {
      profileId,
      title: trimmedTitle,
      doctorName: state.doctorName.trim() || undefined,
      specialty: state.specialty.trim() || undefined,
      specialtyId: state.specialtyId || undefined,
      location: state.location.trim() || undefined,
      // Always sent, null included: on an edit, omitting it would leave no way to unassign
      // somebody once a name has been chosen.
      assignedMemberId: state.assignedMember || null,
      appointmentDate: appointmentTimestamp,
      notes: state.notes.trim() || undefined,
      // Only ever sent when creating: changing the rule of an existing series is a
      // different operation from editing one visit, and is not offered here.
      ...(mode === 'create' && state.repeatFrequency
        ? {
            recurrence: {
              frequency: state.repeatFrequency,
              interval: Number(state.repeatInterval) || 1,
              count: Number(state.repeatCount) || 2,
            },
          }
        : {}),
    };

    try {
      if (mode === 'create') {
        await createAppointment(payload).unwrap();
        toast.success('Appointment saved.');
        router.push(`${appointmentRoutes.list}?profileId=${encodeURIComponent(profileId)}`);
        return;
      }

      if (!appointment) {
        toast.error('Appointment record is missing.');
        return;
      }

      const updated = await updateAppointment({
        appointmentId: appointment.id,
        data: payload,
      }).unwrap();

      setState(buildInitialState(updated));
      toast.success('Appointment updated.');
    } catch (error) {
      toast.error(getAppointmentErrorMessage(error, 'Could not save this appointment.'));
    }
  }

  if (mode === 'create') {
    const labelClass = 'mb-2 block text-sm font-medium text-[#2d4a38]';
    return (
      <form onSubmit={handleSubmit} className="space-y-7">
        <section className="space-y-4">
          <SectionTitle title="Visit details" description="Add the provider and appointment type so the care team knows what to expect." />
          <div>
            <label className={labelClass} htmlFor="appointment-title">Appointment title <span className="text-[#b85a2c]">*</span></label>
            <input id="appointment-title" value={state.title} onChange={(event) => setField('title', event.target.value)} className={createFieldClass} placeholder="e.g. Cardiology follow-up" required />
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="appointment-doctor">Doctor name</label><input id="appointment-doctor" value={state.doctorName} onChange={(event) => setField('doctorName', event.target.value)} className={createFieldClass} placeholder="e.g. Dr. Sarah Chen" /></div>
            <div><label className={labelClass} htmlFor="appointment-specialty">Specialty</label><SpecialtyCombobox id="appointment-specialty" value={state.specialty} selectedId={state.specialtyId} onChange={(name, id) => setState((current) => ({ ...current, specialty: name, specialtyId: id }))} disabled={busy} inputClassName={createFieldClass} /></div>
          </div>
          <AssignCareCircleField
            profileId={profileId}
            value={state.assignedMember}
            assigned={appointment?.assignedMember}
            onChange={(value) => setField('assignedMember', value)}
            disabled={busy}
            labelClassName={labelClass}
            inputClassName={createFieldClass}
          />
        </section>
        <section className="space-y-4 border-t border-[#DCE8E0] pt-6">
          <SectionTitle title="Time & place" description="Capture where and when the visit will happen." />
          <div><label className={labelClass} htmlFor="appointment-location">Location</label><input id="appointment-location" value={state.location} onChange={(event) => setField('location', event.target.value)} className={createFieldClass} placeholder="Clinic name or address" /></div>
          <div className="grid gap-5 sm:grid-cols-2">
            <div><label className={labelClass} htmlFor="appointment-date">Date <span className="text-[#b85a2c]">*</span></label><input id="appointment-date" type="date" value={state.appointmentDate} onChange={(event) => setField('appointmentDate', event.target.value)} className={createFieldClass} required /></div>
            <div><label className={labelClass} htmlFor="appointment-time">Time</label><input id="appointment-time" type="time" value={state.appointmentTime} onChange={(event) => setField('appointmentTime', event.target.value)} className={createFieldClass} /></div>
          </div>

          {mode === 'create' ? (
            <div className="rounded-xl border border-[#DCE8E0] bg-[#FBFDFC] p-4">
              <label className={labelClass} htmlFor="appointment-repeat">Repeat</label>
              <div className="flex flex-wrap items-end gap-3">
                <select
                  id="appointment-repeat"
                  value={state.repeatFrequency}
                  onChange={(event) => setField('repeatFrequency', event.target.value as AppointmentEditorState['repeatFrequency'])}
                  className={`${createFieldClass} max-w-[12rem]`}
                >
                  <option value="">Does not repeat</option>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                </select>

                {state.repeatFrequency ? (
                  <>
                    <div>
                      <label className={labelClass} htmlFor="appointment-repeat-interval">Every</label>
                      <input
                        id="appointment-repeat-interval"
                        type="number"
                        min={1}
                        max={52}
                        value={state.repeatInterval}
                        onChange={(event) => setField('repeatInterval', event.target.value)}
                        className={`${createFieldClass} max-w-[6rem]`}
                      />
                    </div>
                    <div>
                      <label className={labelClass} htmlFor="appointment-repeat-count">Times</label>
                      <input
                        id="appointment-repeat-count"
                        type="number"
                        min={2}
                        max={120}
                        value={state.repeatCount}
                        onChange={(event) => setField('repeatCount', event.target.value)}
                        className={`${createFieldClass} max-w-[6rem]`}
                      />
                    </div>
                  </>
                ) : null}
              </div>

              {state.repeatFrequency ? (
                <p className="mt-3 text-xs leading-5 text-[#789087]">
                  Creates {state.repeatCount || '0'} appointments, the first on the date above. Each one can be
                  changed or cancelled on its own afterwards.
                </p>
              ) : null}
            </div>
          ) : null}
        </section>
        <section className="space-y-4 border-t border-[#DCE8E0] pt-6">
          <SectionTitle title="Preparation notes" description="Keep anything the care team should bring or remember in one place." />
          <div><label className={labelClass} htmlFor="appointment-notes">Notes</label><textarea id="appointment-notes" rows={5} value={state.notes} onChange={(event) => setField('notes', event.target.value)} className={createFieldClass} placeholder="Bring insurance card, updated medication list, and recent lab results..." /></div>
        </section>
        <div className="flex flex-col gap-3 border-t border-[#DCE8E0] pt-6 sm:flex-row sm:items-center sm:justify-between"><p className="max-w-sm text-xs leading-5 text-[#5C6D5F]">Appointment details stay connected to the selected care profile.</p><button type="submit" disabled={busy} className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-[#108135] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60">{busy ? 'Saving...' : 'Save appointment'}</button></div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-7">
      <section className="space-y-5">
        <SectionTitle
          title="Visit details"
          description="Update the visit details in one place."
        />

        <div>
            <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-title">
            Appointment title
          </label>
          <input
            id="appointment-title"
            value={state.title}
            onChange={(event) => setField('title', event.target.value)}
            className={fieldClass}
            placeholder="e.g. Cardiology follow-up"
            autoComplete="off"
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-doctor">
              Doctor name
            </label>
            <input
              id="appointment-doctor"
              value={state.doctorName}
              onChange={(event) => setField('doctorName', event.target.value)}
              className={fieldClass}
              placeholder="e.g. Dr. Sarah Chen"
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-specialty">
              Specialty
            </label>
            <SpecialtyCombobox
              id="appointment-specialty"
              value={state.specialty}
              selectedId={state.specialtyId}
              onChange={(name, id) => setState((current) => ({ ...current, specialty: name, specialtyId: id }))}
              disabled={busy}
            />
          </div>
        </div>

        <AssignCareCircleField
          profileId={profileId}
          value={state.assignedMember}
          assigned={appointment?.assignedMember}
          onChange={(value) => setField('assignedMember', value)}
          disabled={busy}
          labelClassName="mb-2 block text-sm font-medium text-[#344B3D]"
          inputClassName={fieldClass}
        />
      </section>

      <section className="space-y-5 border-t border-[#DCE8E0] pt-7">
        <SectionTitle title="Time & place" description="Capture the location and exact time so the care circle can prepare." />

        <div>
          <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-location">
            Location
          </label>
          <input
            id="appointment-location"
            value={state.location}
            onChange={(event) => setField('location', event.target.value)}
            className={fieldClass}
            placeholder="Clinic name or address"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-date">
              Date
            </label>
            <input
              id="appointment-date"
              type="date"
              value={state.appointmentDate}
              onChange={(event) => setField('appointmentDate', event.target.value)}
              className={fieldClass}
              required
            />
          </div>
          <div>
            <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-time">
              Time
            </label>
            <input
              id="appointment-time"
              type="time"
              value={state.appointmentTime}
              onChange={(event) => setField('appointmentTime', event.target.value)}
              className={fieldClass}
            />
          </div>
        </div>
      </section>

      <section className="space-y-5 border-t border-[#DCE8E0] pt-7">
        <SectionTitle title="Preparation notes" description="Keep anything the care team should bring or remember in one place." />

        <div>
          <label className="mb-2 block text-sm font-medium text-[#344B3D]" htmlFor="appointment-notes">
            Notes
          </label>
          <textarea
            id="appointment-notes"
            rows={5}
            value={state.notes}
            onChange={(event) => setField('notes', event.target.value)}
            className={fieldClass}
            placeholder="Bring insurance card, updated medication list, and recent lab results..."
          />
        </div>
      </section>

      <div className="flex flex-col gap-4 border-t border-[#DCE8E0] pt-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-sm leading-6 text-[#82958A]">Appointment details stay connected to the selected care profile.</p>
          {mode === 'edit' && hasUnsavedChanges && !busy ? (
            <p className="mt-1 text-xs font-medium text-[#A65D2A]">You have unsaved changes.</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {mode === 'edit' && appointment ? (
            <Link
              href={appointmentRoutes.detail(appointment.id)}
              className="inline-flex min-h-[42px] items-center justify-center rounded-lg border border-[#B8D9C2] bg-white px-4 py-2.5 text-sm font-semibold text-[#315C42] transition hover:border-[#108135] hover:bg-[#F1F8F3]"
            >
              Back to appointment
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[#108135] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0B722F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving...' : 'Update appointment'}
          </button>
        </div>
      </div>
    </form>
  );
}
