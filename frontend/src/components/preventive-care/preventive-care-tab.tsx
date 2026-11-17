'use client';

import { useEffect, useRef, useState } from 'react';
import { getPreventiveCareErrorMessage, getPreventiveCareStatus, formatPreventiveCareInterval } from '@/lib/preventive-care';
import {
  useCompletePreventiveCareMutation,
  useCreatePreventiveCareMutation,
  useDeletePreventiveCareMutation,
  useSnoozePreventiveCareMutation,
  useUpdatePreventiveCareMutation,
} from '@/store/api/preventiveCareApi';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import type { PreventiveCareItem, PreventiveCareStatus } from '@/types/preventive-care';

type PreventiveCareTabProps = {
  profileId: string;
  initialData: PreventiveCareItem[];
};

type ModalType = 'done' | 'snooze' | 'edit' | 'add' | null;

function StatusBadge({ status }: { status: PreventiveCareStatus }) {
  if (status === 'overdue') {
    return <span className="rounded-md border border-[#F0C8C1] bg-[#FFF0ED] px-2.5 py-1 text-xs font-semibold text-[#C45C4A]">Overdue</span>;
  }
  if (status === 'due-soon') {
    return <span className="rounded-md border border-[#F2C78F] bg-[#FFF5E7] px-2.5 py-1 text-xs font-semibold text-[#B06A2A]">Due soon</span>;
  }
  if (status === 'up-to-date') {
    return <span className="rounded-md border border-[#B8DDBF] bg-[#DDF2E2] px-2.5 py-1 text-xs font-semibold text-[#16803B]">Up to date</span>;
  }
  if (status === 'snoozed') {
    return <span className="rounded-md border border-[#E8D5B7] bg-[#FBF3E8] px-2.5 py-1 text-xs font-semibold text-[#8A6842]">Snoozed</span>;
  }
  return <span className="rounded-md border border-[#DCE8E0] bg-[#F3F8F4] px-2.5 py-1 text-xs font-semibold text-[#789087]">Not recorded</span>;
}

function ChevronDown({ open }: { open: boolean }) {
  return (
    <svg className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
      <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(`${value}T12:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function localDateInput(dayOffset = 0) {
  const date = new Date();
  date.setDate(date.getDate() + dayOffset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function PreventiveCareTab({ profileId, initialData }: PreventiveCareTabProps) {
  const { can } = useProfilePermissions(profileId);
  const canAddScreening = can('preventive_care.add');
  const canEditScreening = can('preventive_care.edit');
  const canDeleteScreening = can('preventive_care.delete');
  const [completePreventiveCare] = useCompletePreventiveCareMutation();
  const [createPreventiveCare] = useCreatePreventiveCareMutation();
  const [deletePreventiveCare] = useDeletePreventiveCareMutation();
  const [snoozePreventiveCare] = useSnoozePreventiveCareMutation();
  const [updatePreventiveCare] = useUpdatePreventiveCareMutation();

  const [items, setItems] = useState<PreventiveCareItem[]>(initialData);
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [selectedItem, setSelectedItem] = useState<PreventiveCareItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [showUpToDate, setShowUpToDate] = useState(false);
  const [showSnoozed, setShowSnoozed] = useState(false);
  const [disclaimerDismissed, setDisclaimerDismissed] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const [doneDate, setDoneDate] = useState('');
  const [snoozeDate, setSnoozeDate] = useState('');
  const [editCareType, setEditCareType] = useState('');
  const [editInterval, setEditInterval] = useState(12);
  const [editLastDone, setEditLastDone] = useState('');
  const [editProviderName, setEditProviderName] = useState('');
  const [editProviderPhone, setEditProviderPhone] = useState('');
  const [editProviderAddress, setEditProviderAddress] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const modalRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setItems(initialData);
  }, [initialData]);

  useEffect(() => {
    if (!successMsg) return undefined;
    const timeout = window.setTimeout(() => setSuccessMsg(null), 4000);
    return () => window.clearTimeout(timeout);
  }, [successMsg]);

  useEffect(() => {
    if (!activeModal) {
      previousFocusRef.current?.focus();
      return undefined;
    }

    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = modalRef.current;
    if (!modal) return undefined;

    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable[0]?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        closeModal();
        return;
      }
      if (event.key !== 'Tab') return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (event.shiftKey) {
        if (document.activeElement === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    modal.addEventListener('keydown', handleKeyDown);
    return () => modal.removeEventListener('keydown', handleKeyDown);
  }, [activeModal]);

  function closeModal() {
    setActiveModal(null);
    setSelectedItem(null);
    setError(null);
    setIsPending(false);
  }

  function showSuccess(message: string) {
    setSuccessMsg(message);
  }

  function openDone(item: PreventiveCareItem) {
    setSelectedItem(item);
    setDoneDate(new Date().toISOString().slice(0, 10));
    setError(null);
    setActiveModal('done');
  }

  function openSnooze(item: PreventiveCareItem) {
    setSelectedItem(item);
    const next = new Date();
    next.setDate(next.getDate() + 30);
    setSnoozeDate(next.toISOString().slice(0, 10));
    setError(null);
    setActiveModal('snooze');
  }

  function openEdit(item: PreventiveCareItem) {
    setSelectedItem(item);
    setEditCareType(item.careType);
    setEditInterval(item.recommendedIntervalMonths);
    setEditLastDone(item.lastCompletedDate ?? '');
    setEditProviderName(item.providerName ?? '');
    setEditProviderPhone(item.providerPhone ?? '');
    setEditProviderAddress(item.providerAddress ?? '');
    setEditNotes(item.notes ?? '');
    setError(null);
    setActiveModal('edit');
  }

  function openAdd() {
    setSelectedItem(null);
    setEditCareType('');
    setEditInterval(12);
    setEditLastDone('');
    setEditProviderName('');
    setEditProviderPhone('');
    setEditProviderAddress('');
    setEditNotes('');
    setError(null);
    setActiveModal('add');
  }

  async function handleMarkDone() {
    if (!selectedItem || !doneDate) return;
    setIsPending(true);
    setError(null);
    try {
      const updated = await completePreventiveCare({ id: selectedItem.id, completedDate: doneDate }).unwrap();
      setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      closeModal();
      showSuccess(`${selectedItem.careType} marked as completed.`);
    } catch (requestError) {
      setError(getPreventiveCareErrorMessage(requestError, 'We could not mark this screening as completed.'));
      setIsPending(false);
    }
  }

  async function handleSnooze() {
    if (!selectedItem || !snoozeDate) return;
    setIsPending(true);
    setError(null);
    try {
      const updated = await snoozePreventiveCare({ id: selectedItem.id, snoozedUntil: snoozeDate }).unwrap();
      setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
      closeModal();
      showSuccess(`Reminder snoozed until ${formatDate(snoozeDate)}.`);
    } catch (requestError) {
      setError(getPreventiveCareErrorMessage(requestError, 'We could not snooze this reminder.'));
      setIsPending(false);
    }
  }

  async function handleUpsert() {
    if (!editCareType.trim()) {
      setError('Screening name is required.');
      return;
    }

    setIsPending(true);
    setError(null);

    try {
      if (selectedItem) {
        const updated = await updatePreventiveCare({
          id: selectedItem.id,
          data: {
            profileId,
            careType: editCareType,
            recommendedIntervalMonths: editInterval,
            lastCompletedDate: editLastDone || null,
            providerName: editProviderName || null,
            providerPhone: editProviderPhone || null,
            providerAddress: editProviderAddress || null,
            notes: editNotes || null,
          },
        }).unwrap();

        setItems((current) => current.map((item) => (item.id === updated.id ? updated : item)));
        closeModal();
        showSuccess(`${updated.careType} updated.`);
        return;
      }

      const created = await createPreventiveCare({
        profileId,
        careType: editCareType,
        recommendedIntervalMonths: editInterval,
        lastCompletedDate: editLastDone || null,
        providerName: editProviderName || null,
        providerPhone: editProviderPhone || null,
        providerAddress: editProviderAddress || null,
        notes: editNotes || null,
      }).unwrap();

      setItems((current) => [...current, created].sort((left, right) => left.careType.localeCompare(right.careType)));
      closeModal();
      showSuccess(`${created.careType} added.`);
    } catch (requestError) {
      setError(getPreventiveCareErrorMessage(requestError));
      setIsPending(false);
    }
  }

  async function handleDelete(item: PreventiveCareItem) {
    const confirmed = window.confirm(`Remove ${item.careType} from preventive care?`);
    if (!confirmed) return;

    setError(null);
    try {
      await deletePreventiveCare(item.id).unwrap();
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      showSuccess(`${item.careType} removed.`);
    } catch (requestError) {
      setError(getPreventiveCareErrorMessage(requestError, 'We could not remove this screening.'));
    }
  }

  const inputClass =
    'w-full rounded-lg border border-[#B8DDBF] bg-white px-3 py-2.5 text-sm text-[#1A2E22] shadow-sm outline-none ring-[#16803B]/20 placeholder:text-[#9AAEA1] focus:border-[#16803B] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#365443]';

  const needsAttention = items.filter((item) => {
    const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil);
    return status === 'overdue' || status === 'due-soon' || status === 'unknown';
  });
  const overdueCount = items.filter((item) => getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil) === 'overdue').length;
  const snoozed = items.filter((item) => getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil) === 'snoozed');
  const upToDate = items.filter((item) => getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil) === 'up-to-date');
  return (
    <div className="space-y-5">
      {successMsg ? <div className="rounded-xl border border-[#B8DDBF] bg-[#F0FAF2] px-4 py-3 text-sm font-medium text-[#16803B]">✓ {successMsg}</div> : null}

      {!disclaimerDismissed ? (
        <div className="flex items-start gap-3 rounded-2xl border border-[#D0E5D5] bg-[#EBF4EE] px-5 py-4 sm:px-6">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16803B" strokeWidth="1.9" className="mt-0.5 shrink-0" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4M12 16h.01" strokeLinecap="round" />
          </svg>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-[#1A2E22]">Why preventive care matters</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#789087]">
              Preventive care helps you stay healthy by detecting potential issues early, reducing the risk of serious illness, and supporting long-term well-being.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#789087]">
              For guidance only: these recommendations are general guidelines based on age and sex from USPSTF, CDC, and ACS sources. They are not a substitute for personalized medical advice. Always consult your doctor or care team before making health decisions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDisclaimerDismissed(true)}
            aria-label="Dismiss disclaimer"
            className="shrink-0 rounded-lg p-1 text-[#789087] transition-colors hover:bg-[#DDF2E2] hover:text-[#16803B]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-[#DCE8E0] bg-white shadow-[0_12px_28px_rgba(26,46,34,0.05)]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E8F0EA] px-5 py-5 sm:px-6">
        <p className="text-sm font-medium text-[#789087]">Track recurring health screenings and get reminders when they are due. Stay ahead, stay well.</p>
        {canAddScreening ? (
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#16803B] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#0F6B31]"
        >
          + Add screening
        </button>
        ) : null}
      </div>

      {needsAttention.length > 0 ? (
        <div className="flex items-center gap-2 border-b border-[#E8F0EA] bg-[#F4F6F5] px-5 py-3 sm:px-6">
          <span className="h-3 w-3 rounded-full bg-[#E33B3B]" aria-hidden />
          <p className="text-sm font-semibold text-[#365443]">
            {overdueCount > 0 ? `${overdueCount} overdue ${overdueCount === 1 ? 'reminder' : 'reminders'}` : `${needsAttention.length} ${needsAttention.length === 1 ? 'reminder needs' : 'reminders need'} attention`}
          </p>
        </div>
      ) : null}

      {error && !activeModal ? <p className="mx-5 mt-4 rounded-lg border border-[#F0C8C1] bg-[#FFF8F6] px-3 py-2 text-sm text-[#C45C4A] sm:mx-6">{error}</p> : null}

      {items.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <p className="text-[#789087]">No screenings added yet.</p>
          {canAddScreening ? (
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 inline-flex rounded-lg bg-[#16803B] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0F6B31]"
          >
            Add first screening
          </button>
          ) : null}
        </div>
      ) : (
        <div className="space-y-6 px-5 py-5 sm:px-6">
          {needsAttention.length > 0 ? (
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#C45C4A] text-[10px] font-bold text-white">{needsAttention.length}</span>
                <h2 className="text-sm font-semibold text-[#1A2E22]">Needs attention</h2>
              </div>
              <div className="divide-y divide-[#E8F0EA] rounded-xl border border-[#DCE8E0] px-5 sm:px-6">
                {needsAttention.map((item) => (
                  <ScreeningCard key={item.id} item={item} onDone={openDone} onEdit={openEdit} onSnooze={openSnooze} onDelete={handleDelete} canEdit={canEditScreening} canDelete={canDeleteScreening} />
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-[#B8DDBF] bg-[#EBF4EE] px-5 py-4">
              <p className="text-sm font-semibold text-[#16803B]">✓ No screenings need attention</p>
              <p className="mt-0.5 text-xs text-[#789087]">Nothing needs attention right now.</p>
            </div>
          )}

          {snoozed.length > 0 ? (
            <div>
              <button
                type="button"
                onClick={() => setShowSnoozed((current) => !current)}
                className="flex w-full items-center justify-between rounded-xl border border-[#DCE8E0] bg-white px-4 py-3 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]"
              >
                <span className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FBF3E8] text-[10px] font-bold text-[#8A6842]">{snoozed.length}</span>Snoozed</span>
                <ChevronDown open={showSnoozed} />
              </button>
              {showSnoozed ? <div className="mt-3 divide-y divide-[#E8F0EA] rounded-xl border border-[#DCE8E0] px-5 sm:px-6">{snoozed.map((item) => <ScreeningCard key={item.id} item={item} compact onDone={openDone} onEdit={openEdit} onSnooze={openSnooze} onDelete={handleDelete} canEdit={canEditScreening} canDelete={canDeleteScreening} />)}</div> : null}
            </div>
          ) : null}

          {upToDate.length > 0 ? (
            <div>
              <button
                type="button"
                onClick={() => setShowUpToDate((current) => !current)}
                className="flex w-full items-center justify-between rounded-xl border border-[#DCE8E0] bg-white px-4 py-3 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]"
              >
                <span className="flex items-center gap-2"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EBF4EE] text-[10px] font-bold text-[#16803B]">{upToDate.length}</span>Up to date</span>
                <ChevronDown open={showUpToDate} />
              </button>
              {showUpToDate ? <div className="mt-3 divide-y divide-[#E8F0EA] rounded-xl border border-[#DCE8E0] px-5 sm:px-6">{upToDate.map((item) => <ScreeningCard key={item.id} item={item} compact onDone={openDone} onEdit={openEdit} onSnooze={openSnooze} onDelete={handleDelete} canEdit={canEditScreening} canDelete={canDeleteScreening} />)}</div> : null}
            </div>
          ) : null}
        </div>
      )}
      {items.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E8F0EA] px-5 py-4 text-xs text-[#789087] sm:px-6">
          <span>Showing 1 to {items.length} of {items.length} reminders</span>
        </div>
      ) : null}
      </section>

      {activeModal === 'done' && selectedItem ? (
        <ModalFrame modalRef={modalRef} onClose={closeModal}>
          <h2 className="font-display text-xl text-[#1A2E22]">Mark as completed</h2>
          <p className="mt-1 text-sm text-[#5C6D5F]">{selectedItem.careType}</p>
          <div className="mt-5">
            <label className={labelClass} htmlFor="done-date">Date completed</label>
            <input id="done-date" type="date" max={localDateInput()} value={doneDate} onChange={(event) => setDoneDate(event.target.value)} className={inputClass} />
          </div>
          {error ? <p className="mt-3 rounded-lg border border-[#F0C8C1] bg-[#FFF8F6] px-3 py-2 text-sm text-[#C45C4A]">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeModal} className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#789087] transition hover:bg-[#F7FBF8]">Cancel</button>
            <button type="button" onClick={handleMarkDone} disabled={isPending || !doneDate} className="rounded-lg bg-[#16803B] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0F6B31] disabled:opacity-60">{isPending ? 'Saving...' : 'Confirm'}</button>
          </div>
        </ModalFrame>
      ) : null}

      {activeModal === 'snooze' && selectedItem ? (
        <ModalFrame modalRef={modalRef} onClose={closeModal}>
          <h2 className="font-display text-xl text-[#1A2E22]">Remind me later</h2>
          <p className="mt-1 text-sm text-[#5C6D5F]">When should we remind you about {selectedItem.careType}?</p>
          <div className="mt-5">
            <label className={labelClass} htmlFor="snooze-date">Remind me on</label>
            <input id="snooze-date" type="date" min={localDateInput(1)} value={snoozeDate} onChange={(event) => setSnoozeDate(event.target.value)} className={inputClass} />
          </div>
          {error ? <p className="mt-3 rounded-lg border border-[#F0C8C1] bg-[#FFF8F6] px-3 py-2 text-sm text-[#C45C4A]">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeModal} className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#789087] transition hover:bg-[#F7FBF8]">Cancel</button>
            <button type="button" onClick={handleSnooze} disabled={isPending || !snoozeDate} className="rounded-lg bg-[#16803B] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0F6B31] disabled:opacity-60">{isPending ? 'Saving...' : 'Snooze'}</button>
          </div>
        </ModalFrame>
      ) : null}

      {(activeModal === 'edit' || activeModal === 'add') ? (
        <ModalFrame modalRef={modalRef} onClose={closeModal} wide>
          <h2 className="font-display text-xl text-[#1A2E22]">{activeModal === 'add' ? 'Add screening' : `Edit ${selectedItem?.careType}`}</h2>
          <div className="mt-5 space-y-4">
            <div>
              <label className={labelClass} htmlFor="edit-care-type">Screening name</label>
              <input id="edit-care-type" value={editCareType} onChange={(event) => setEditCareType(event.target.value)} className={inputClass} placeholder="e.g. Eye exam" />
            </div>
            <div>
              <label className={labelClass} htmlFor="edit-interval">Recommended interval (months)</label>
              <input id="edit-interval" type="number" min={1} max={240} value={editInterval} onChange={(event) => setEditInterval(Number(event.target.value))} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="edit-last-done">Last completed date</label>
              <input id="edit-last-done" type="date" max={localDateInput()} value={editLastDone} onChange={(event) => setEditLastDone(event.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass} htmlFor="edit-provider-name">Provider name</label>
              <input id="edit-provider-name" value={editProviderName} onChange={(event) => setEditProviderName(event.target.value)} className={inputClass} placeholder="e.g. Dr. Smith" />
            </div>
            <div>
              <label className={labelClass} htmlFor="edit-provider-phone">Provider phone</label>
              <input id="edit-provider-phone" type="tel" value={editProviderPhone} onChange={(event) => setEditProviderPhone(event.target.value)} className={inputClass} placeholder="e.g. (555) 123-4567" />
            </div>
            <div>
              <label className={labelClass} htmlFor="edit-provider-address">Provider address</label>
              <input id="edit-provider-address" value={editProviderAddress} onChange={(event) => setEditProviderAddress(event.target.value)} className={inputClass} placeholder="e.g. 123 Main St" />
            </div>
            <div>
              <label className={labelClass} htmlFor="edit-notes">Notes</label>
              <textarea id="edit-notes" rows={3} value={editNotes} onChange={(event) => setEditNotes(event.target.value)} className={inputClass} placeholder="Any additional notes..." />
            </div>
          </div>
          {error ? <p className="mt-3 rounded-lg border border-[#F0C8C1] bg-[#FFF8F6] px-3 py-2 text-sm text-[#C45C4A]">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeModal} className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#789087] transition hover:bg-[#F7FBF8]">Cancel</button>
            <button type="button" onClick={handleUpsert} disabled={isPending} className="rounded-lg bg-[#16803B] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#0F6B31] disabled:opacity-60">{isPending ? 'Saving...' : activeModal === 'add' ? 'Add screening' : 'Save changes'}</button>
          </div>
        </ModalFrame>
      ) : null}
    </div>
  );
}

function ModalFrame({
  children,
  modalRef,
  onClose,
  wide = false,
}: {
  children: React.ReactNode;
  modalRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={onClose} aria-hidden />
      <div
        ref={modalRef}
        className={`relative w-full rounded-2xl border border-[#DCE8E0] bg-white p-6 shadow-[0_24px_60px_rgba(26,46,34,0.2)] ${wide ? 'max-h-[90vh] max-w-[670px] overflow-y-auto' : 'max-w-sm'}`}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * The icon beside a screening.
 *
 * These were single characters chosen for vaguely resembling something — a dagger for a flu
 * shot, a lozenge for a blood test. They render in whatever the system font supplies and
 * match nothing else in the app, so each is now a drawn icon in the same stroked style.
 */
type ScreeningIconName = 'syringe' | 'droplet' | 'heart' | 'bone' | 'scan' | 'tooth' | 'check';

function ScreeningIcon({ name }: { name: ScreeningIconName }) {
  const props = { className: 'h-6 w-6', viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, 'aria-hidden': true } as const;

  if (name === 'syringe') {
    return <svg {...props}><path d="m14 4 6 6M17 7l-8.5 8.5L5 19l-1-1 3.5-3.5L16 6" strokeLinecap="round" strokeLinejoin="round" /><path d="m11 9 4 4" strokeLinecap="round" /></svg>;
  }
  if (name === 'droplet') {
    return <svg {...props}><path d="M12 3.5s6 6.4 6 10.2A6 6 0 0 1 6 13.7C6 9.9 12 3.5 12 3.5Z" strokeLinejoin="round" /></svg>;
  }
  if (name === 'heart') {
    return <svg {...props}><path d="M4.6 12.2C2.4 7.8 7.5 4.4 10.5 7.5l1.5 1.6 1.6-1.6c3-3.1 8.1.3 5.9 4.7-1.6 3.4-7.5 7.3-7.5 7.3s-5.9-3.9-7.4-7.3Z" strokeLinejoin="round" /></svg>;
  }
  if (name === 'bone') {
    return <svg {...props}><path d="M7 17a2.5 2.5 0 1 1 2-4.2l3.2-3.2A2.5 2.5 0 1 1 16.5 7a2.5 2.5 0 1 1-.3 4.9l-3.3 3.3A2.5 2.5 0 1 1 7 17Z" strokeLinejoin="round" /></svg>;
  }
  if (name === 'scan') {
    return <svg {...props}><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" strokeLinecap="round" /><path d="M4 12h16" strokeLinecap="round" /></svg>;
  }
  if (name === 'tooth') {
    return <svg {...props}><path d="M12 4c2 0 2.5-1 4.5-1S20 4.7 20 7.5c0 3-1.4 4.2-1.9 7.2-.4 2.4-.7 5.3-2.3 5.3-1.4 0-1.6-2.2-1.9-4.1-.2-1.3-.7-2.4-1.9-2.4s-1.7 1.1-1.9 2.4C9.8 17.8 9.6 20 8.2 20c-1.6 0-1.9-2.9-2.3-5.3C5.4 11.7 4 10.5 4 7.5 4 4.7 5.5 3 7.5 3S10 4 12 4Z" strokeLinejoin="round" /></svg>;
  }
  return <svg {...props}><circle cx="12" cy="12" r="8.5" /><path d="m8.5 12 2.5 2.5 4.5-5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

function getScreeningTone(careType: string) {
  const name = careType.toLowerCase();
  if (name.includes('flu') || name.includes('vaccine')) return { background: 'bg-[#FFF4E2]', color: 'text-[#E8A526]', icon: 'syringe' as const };
  if (name.includes('diabetes') || name.includes('blood')) return { background: 'bg-[#E7F5FC]', color: 'text-[#20A4DF]', icon: 'droplet' as const };
  if (name.includes('heart') || name.includes('physical')) return { background: 'bg-[#FFF0F0]', color: 'text-[#F04B5F]', icon: 'heart' as const };
  if (name.includes('bone')) return { background: 'bg-[#FFF4E2]', color: 'text-[#E8A526]', icon: 'bone' as const };
  if (name.includes('hearing') || name.includes('lung') || name.includes('cancer')) return { background: 'bg-[#F3ECFF]', color: 'text-[#8E52E8]', icon: 'scan' as const };
  if (name.includes('dental')) return { background: 'bg-[#E6F6FA]', color: 'text-[#1C9EBA]', icon: 'tooth' as const };
  return { background: 'bg-[#EBF4EE]', color: 'text-[#16803B]', icon: 'check' as const };
}

function ScreeningCard({
  item,
  compact = false,
  onDone,
  onEdit,
  onSnooze,
  onDelete,
  canEdit,
  canDelete,
}: {
  item: PreventiveCareItem;
  compact?: boolean;
  onDone: (item: PreventiveCareItem) => void;
  onEdit: (item: PreventiveCareItem) => void;
  onSnooze: (item: PreventiveCareItem) => void;
  onDelete: (item: PreventiveCareItem) => void;
  /** Marking done, snoozing and editing are all `preventive_care.edit`. */
  canEdit: boolean;
  canDelete: boolean;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil);
  const tone = getScreeningTone(item.careType);

  return (
    <article className="group py-5 sm:py-6">
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[3.5rem_minmax(0,1.2fr)_minmax(0,1fr)_auto] lg:items-center lg:gap-5">
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${tone.background} ${tone.color}`} aria-hidden>
          <ScreeningIcon name={tone.icon} />
        </div>

        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-base font-semibold text-[#1A2E22]">{item.careType}</h3>
            {item.snoozedUntil ? <span className="text-xs text-[#789087]">Snoozed until {formatDate(item.snoozedUntil)}</span> : null}
          </div>
          <p className="mt-2 text-xs text-[#789087]">Last completed</p>
          <p className="text-sm font-semibold text-[#365443]">{formatDate(item.lastCompletedDate) ?? 'Not recorded'}</p>
        </div>

        <div className="min-w-0">
          <StatusBadge status={status} />
          <p className="mt-2 text-xs text-[#789087]">Recommended</p>
          <p className="text-sm font-semibold text-[#365443]">{formatPreventiveCareInterval(item.recommendedIntervalMonths)}</p>
          <p className="mt-1 text-xs text-[#789087]">
            {status === 'overdue' ? 'Due date: ' : 'Next date: '}{formatDate(item.nextDueDate) ?? 'Set last completed date'}
          </p>
        </div>

        <div className="relative flex items-center gap-2 lg:justify-self-end">
          {canEdit ? (
            <button
              type="button"
              onClick={() => onDone(item)}
              className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-xs font-semibold text-[#16803B] transition hover:border-[#B8DDBF] hover:bg-[#F0FAF2]"
            >
              Mark as done
            </button>
          ) : null}
          {canEdit || canDelete ? (
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((current) => !current)}
              aria-label="More options"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white text-[#789087] transition hover:bg-[#F7FBF8]"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <circle cx="5" cy="12" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="19" cy="12" r="1.5" />
              </svg>
            </button>
            {menuOpen ? (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden />
                <div className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-lg border border-[#DCE8E0] bg-white shadow-lg">
                  {canEdit ? <button type="button" onClick={() => { setMenuOpen(false); onSnooze(item); }} className="w-full px-4 py-2.5 text-left text-sm text-[#789087] hover:bg-[#F7FBF8]">Snooze</button> : null}
                  {canEdit ? <button type="button" onClick={() => { setMenuOpen(false); onEdit(item); }} className="w-full px-4 py-2.5 text-left text-sm text-[#789087] hover:bg-[#F7FBF8]">Edit</button> : null}
                  {canDelete ? <button type="button" onClick={() => { setMenuOpen(false); onDelete(item); }} className="w-full px-4 py-2.5 text-left text-sm text-[#C45C4A] hover:bg-[#FFF8F6]">Remove</button> : null}
                </div>
              </>
            ) : null}
          </div>
          ) : null}
        </div>
      </div>

      {!compact && (item.providerName || item.providerAddress || item.notes) ? (
        <dl className="mt-4 grid gap-2 border-t border-[#E8F0EA] pt-3 text-xs text-[#789087] sm:grid-cols-2 lg:ml-[4.25rem]">
          {item.providerName ? <div><dt className="font-medium text-[#9AAEA1]">Provider</dt><dd className="text-[#365443]">{item.providerName}{item.providerPhone ? ` · ${item.providerPhone}` : ''}</dd></div> : null}
          {item.providerAddress ? <div><dt className="font-medium text-[#9AAEA1]">Address</dt><dd className="text-[#365443]">{item.providerAddress}</dd></div> : null}
          {item.notes ? <div className="sm:col-span-2"><dt className="font-medium text-[#9AAEA1]">Notes</dt><dd className="text-[#365443]">{item.notes}</dd></div> : null}
        </dl>
      ) : null}

      {!compact ? (
        <p className="mt-3 border-t border-[#E8F0EA] pt-3 text-xs text-[#9AAEA1]">
          Guideline: USPSTF · CDC · ACS
        </p>
      ) : null}

      {status === 'overdue' || status === 'due-soon' ? (
        <div className="mt-4 rounded-lg border border-[#F2C78F] bg-[#FFF5E7] px-4 py-3 lg:ml-[4.25rem]">
          <p className="text-xs text-[#B06A2A]">
            <span className="font-semibold">Time to schedule.</span>{' '}
            {item.providerName
              ? `${item.providerName} last saw this patient ${item.lastCompletedDate ? `on ${formatDate(item.lastCompletedDate)}` : 'at an unrecorded date'}.`
              : item.lastCompletedDate
                ? `This patient was last seen on ${formatDate(item.lastCompletedDate)}.`
                : 'This screening needs to be scheduled.'}
          </p>
          {canEdit ? (
            <button type="button" onClick={() => onSnooze(item)} className="mt-2 rounded-lg border border-[#F2C78F] bg-white px-3 py-1.5 text-xs font-semibold text-[#B06A2A] transition hover:bg-[#FFF0D8]">
              Remind me later
            </button>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}
