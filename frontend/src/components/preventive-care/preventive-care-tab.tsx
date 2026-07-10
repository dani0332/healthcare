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
import type { PreventiveCareItem, PreventiveCareStatus } from '@/types/preventive-care';

type PreventiveCareTabProps = {
  profileId: string;
  initialData: PreventiveCareItem[];
};

type ModalType = 'done' | 'snooze' | 'edit' | 'add' | null;

function StatusBadge({ status }: { status: PreventiveCareStatus }) {
  if (status === 'overdue') {
    return <span className="rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-2.5 py-0.5 text-xs font-semibold text-[#9b4336]">Overdue</span>;
  }
  if (status === 'due-soon') {
    return <span className="rounded-full border border-[#F2A97E]/50 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">Due soon</span>;
  }
  if (status === 'up-to-date') {
    return <span className="rounded-full border border-[#3B6B4E]/45 bg-[#EBF4EE] px-2.5 py-0.5 text-xs font-semibold text-[#2d5c3d]">Up to date</span>;
  }
  if (status === 'snoozed') {
    return <span className="rounded-full border border-[#E8D5B7] bg-[#FBF3E8] px-2.5 py-0.5 text-xs font-semibold text-[#8a6842]">Snoozed</span>;
  }
  return <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-semibold text-[#8A9A8D]">Not recorded</span>;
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
    'w-full rounded-lg border border-[#3B6B4E]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#3B6B4E]/30 placeholder:text-[#8a9a8d] focus:border-[#3B6B4E] focus:ring-2';
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]';

  const needsAttention = items.filter((item) => {
    const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil);
    return status === 'overdue' || status === 'due-soon' || status === 'unknown';
  });
  const upToDate = items.filter((item) => {
    const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil);
    return status === 'up-to-date';
  });
  const snoozed = items.filter((item) => {
    const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil);
    return status === 'snoozed';
  });

  return (
    <div>
      {successMsg ? <div className="mb-4 rounded-xl border border-[#3B6B4E]/40 bg-[#EBF4EE] px-4 py-3 text-sm font-medium text-[#2d5c3d]">✓ {successMsg}</div> : null}

      {!disclaimerDismissed ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#3B6B4E]/35 bg-[#EBF4EE] px-5 py-4">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#315C42" strokeWidth="1.9" className="mt-0.5 shrink-0" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4M12 16h.01" strokeLinecap="round" />
          </svg>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#2d4a38]">For guidance only</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#315C42]">
              These recommendations are general guidelines based on age and sex from USPSTF, CDC, and ACS sources. They are not a substitute for personalized medical advice. Always consult your doctor or care team before making health decisions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDisclaimerDismissed(true)}
            aria-label="Dismiss disclaimer"
            className="shrink-0 rounded-full p-1 text-[#315C42] transition-colors hover:bg-[#DDEFE4] hover:text-[#2d4a38]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#5C6D5F]">Track recurring health screenings and get reminders when they are due.</p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#315C42]"
        >
          + Add screening
        </button>
      </div>

      {error && !activeModal ? <p className="mb-4 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
          <p className="text-[#5C6D5F]">No screenings added yet.</p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 inline-flex rounded-2xl bg-[#3B6B4E] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#315C42]"
          >
            Add first screening
          </button>
        </div>
      ) : (
        <div className="space-y-6">
          {needsAttention.length > 0 ? (
            <div>
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c45c4a] text-[10px] font-bold text-white">{needsAttention.length}</span>
                <h2 className="text-sm font-semibold text-[#1A2E22]">Needs attention</h2>
              </div>
              <div className="space-y-3">
                {needsAttention.map((item) => (
                  <ScreeningCard
                    key={item.id}
                    item={item}
                    onDone={openDone}
                    onEdit={openEdit}
                    onSnooze={openSnooze}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#3B6B4E]/30 bg-[#EBF4EE] px-5 py-4">
              <p className="text-sm font-semibold text-[#2d5c3d]">✓ No screenings need attention</p>
              <p className="mt-0.5 text-xs text-[#315C42]">Nothing needs attention right now.</p>
            </div>
          )}

          {snoozed.length > 0 ? (
            <div>
              <button
                type="button"
                onClick={() => setShowSnoozed((current) => !current)}
                className="flex w-full items-center justify-between rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FBF3E8] text-[10px] font-bold text-[#8a6842]">{snoozed.length}</span>
                  Snoozed
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" className={`transition-transform ${showSnoozed ? 'rotate-180' : ''}`} aria-hidden>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              {showSnoozed ? (
                <div className="mt-3 space-y-3">
                  {snoozed.map((item) => (
                    <ScreeningCard
                      key={item.id}
                      item={item}
                      compact
                      onDone={openDone}
                      onEdit={openEdit}
                      onSnooze={openSnooze}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}

          {upToDate.length > 0 ? (
            <div>
              <button
                type="button"
                onClick={() => setShowUpToDate((current) => !current)}
                className="flex w-full items-center justify-between rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
              >
                <span className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EBF4EE] text-[10px] font-bold text-[#2d5c3d]">{upToDate.length}</span>
                  Up to date
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" className={`transition-transform ${showUpToDate ? 'rotate-180' : ''}`} aria-hidden>
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              {showUpToDate ? (
                <div className="mt-3 space-y-3">
                  {upToDate.map((item) => (
                    <ScreeningCard
                      key={item.id}
                      item={item}
                      compact
                      onDone={openDone}
                      onEdit={openEdit}
                      onSnooze={openSnooze}
                      onDelete={handleDelete}
                    />
                  ))}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      )}

      {activeModal === 'done' && selectedItem ? (
        <ModalFrame modalRef={modalRef} onClose={closeModal}>
          <h2 className="font-display text-xl text-[#1A2E22]">Mark as completed</h2>
          <p className="mt-1 text-sm text-[#5C6D5F]">{selectedItem.careType}</p>
          <div className="mt-5">
            <label className={labelClass} htmlFor="done-date">Date completed</label>
            <input id="done-date" type="date" max={localDateInput()} value={doneDate} onChange={(event) => setDoneDate(event.target.value)} className={inputClass} />
          </div>
          {error ? <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeModal} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
            <button type="button" onClick={handleMarkDone} disabled={isPending || !doneDate} className="rounded-full bg-[#3B6B4E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:opacity-60">{isPending ? 'Saving...' : 'Confirm'}</button>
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
          {error ? <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeModal} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
            <button type="button" onClick={handleSnooze} disabled={isPending || !snoozeDate} className="rounded-full bg-[#3B6B4E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:opacity-60">{isPending ? 'Saving...' : 'Snooze'}</button>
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
          {error ? <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}
          <div className="mt-6 flex justify-end gap-3">
            <button type="button" onClick={closeModal} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
            <button type="button" onClick={handleUpsert} disabled={isPending} className="rounded-full bg-[#3B6B4E] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:opacity-60">{isPending ? 'Saving...' : activeModal === 'add' ? 'Add screening' : 'Save changes'}</button>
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
        className={`relative border border-[#E8E0D8] bg-white p-9 shadow-xl ${wide ? 'max-h-[90vh] w-full max-w-[670px] overflow-y-auto' : 'w-full max-w-sm rounded-2xl'}`}
      >
        {children}
      </div>
    </div>
  );
}

function ScreeningCard({
  item,
  compact = false,
  onDone,
  onEdit,
  onSnooze,
  onDelete,
}: {
  item: PreventiveCareItem;
  compact?: boolean;
  onDone: (item: PreventiveCareItem) => void;
  onEdit: (item: PreventiveCareItem) => void;
  onSnooze: (item: PreventiveCareItem) => void;
  onDelete: (item: PreventiveCareItem) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil);

  return (
    <article
      className={`rounded-2xl border bg-white p-5 shadow-sm ${
        status === 'overdue' ? 'border-[#c45c4a]/30' : status === 'due-soon' ? 'border-[#F2A97E]/40' : 'border-[#E8E0D8]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-display text-lg text-[#1A2E22]">{item.careType}</h3>
            <StatusBadge status={status} />
            {item.snoozedUntil ? (
              <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs text-[#8A9A8D]">
                Snoozed until {formatDate(item.snoozedUntil)}
              </span>
            ) : null}
          </div>

          {!compact ? (
            <dl className="mt-3 space-y-1 text-sm text-[#5C6D5F]">
              <div className="flex gap-2">
                <dt className="w-32 shrink-0">Last completed</dt>
                <dd className="font-medium text-[#1A2E22]">{formatDate(item.lastCompletedDate) ?? 'Not recorded'}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-32 shrink-0">Recommended</dt>
                <dd className="font-medium text-[#1A2E22]">{formatPreventiveCareInterval(item.recommendedIntervalMonths)}</dd>
              </div>
              <div className="flex gap-2">
                <dt className="w-32 shrink-0">Next due</dt>
                <dd className="font-medium text-[#1A2E22]">{formatDate(item.nextDueDate) ?? 'Set last completed date'}</dd>
              </div>
              {item.providerName ? (
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0">Provider</dt>
                  <dd className="font-medium text-[#1A2E22]">
                    {item.providerName}
                    {item.providerPhone ? (
                      <span className="ml-2 text-[#315C42]">
                        {item.providerPhone}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ) : null}
              {item.providerAddress ? (
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0">Address</dt>
                  <dd className="font-medium text-[#1A2E22]">{item.providerAddress}</dd>
                </div>
              ) : null}
              {item.notes ? (
                <div className="flex gap-2">
                  <dt className="w-32 shrink-0">Notes</dt>
                  <dd className="text-[#5C6D5F]">{item.notes}</dd>
                </div>
              ) : null}
              <div className="flex gap-2 pt-1">
                <dt className="w-32 shrink-0 text-[#B0BAB4]">Guideline</dt>
                <dd className="text-xs text-[#B0BAB4]">USPSTF · CDC · ACS</dd>
              </div>
            </dl>
          ) : (
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Next due: {formatDate(item.nextDueDate) ?? '—'} · {formatPreventiveCareInterval(item.recommendedIntervalMonths)}
            </p>
          )}
        </div>

        <div className="relative flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onDone(item)}
            className="rounded-full border border-[#3B6B4E]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#315C42] transition hover:bg-[#EBF4EE]"
          >
            Mark as done
          </button>
          <div className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((current) => !current)}
              aria-label="More options"
              className="flex h-7 w-7 items-center justify-center rounded-full border border-[#E8E0D8] bg-white text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <circle cx="5" cy="12" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="19" cy="12" r="1.5" />
              </svg>
            </button>
            {menuOpen ? (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} aria-hidden />
                <div className="absolute right-0 z-20 mt-1 w-36 overflow-hidden rounded-xl border border-[#E8E0D8] bg-white shadow-lg">
                  <button type="button" onClick={() => { setMenuOpen(false); onSnooze(item); }} className="w-full px-4 py-2.5 text-left text-sm text-[#5C6D5F] hover:bg-[#F3EEE8]">
                    Snooze
                  </button>
                  <button type="button" onClick={() => { setMenuOpen(false); onEdit(item); }} className="w-full px-4 py-2.5 text-left text-sm text-[#5C6D5F] hover:bg-[#F3EEE8]">
                    Edit
                  </button>
                  <button type="button" onClick={() => { setMenuOpen(false); onDelete(item); }} className="w-full px-4 py-2.5 text-left text-sm text-[#9b4336] hover:bg-[#fdf4f2]">
                    Remove
                  </button>
                </div>
              </>
            ) : null}
          </div>
        </div>
      </div>

      {status === 'overdue' || status === 'due-soon' ? (
        <div className="mt-4 rounded-xl border border-[#F2A97E]/40 bg-[#FDF0E8] px-4 py-3">
          <p className="text-sm text-[#8b4a24]">
            <span className="font-semibold">Time to schedule!</span>{' '}
            {item.providerName
              ? `${item.providerName} last saw this patient ${item.lastCompletedDate ? `on ${formatDate(item.lastCompletedDate)}` : 'at an unrecorded date'}.`
              : item.lastCompletedDate
                ? `This patient was last seen on ${formatDate(item.lastCompletedDate)}.`
                : 'This screening needs to be scheduled.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSnooze(item)}
              className="rounded-full border border-[#F2A97E]/50 bg-white px-4 py-1.5 text-xs font-semibold text-[#8b4a24] transition hover:bg-[#FDF0E8]"
            >
              Remind me later
            </button>
          </div>
        </div>
      ) : null}
    </article>
  );
}
