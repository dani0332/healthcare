'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import {
  type PreventiveCareRow,
  markPreventiveCareDone,
  snoozePreventiveCare,
  upsertPreventiveCare,
  deletePreventiveCare,
} from '@/app/actions/preventive-care'
import { type PreventiveCareStatus, getPreventiveCareStatus } from '@/lib/preventive-care-utils'

type Props = {
  profileId: string
  initialData: PreventiveCareRow[]
}

function StatusBadge({ status }: { status: PreventiveCareStatus }) {
  if (status === 'overdue')
    return (
      <span className="rounded-full border border-[#c45c4a]/35 bg-[#fdf4f2] px-2.5 py-0.5 text-xs font-semibold text-[#9b4336]">
        Overdue
      </span>
    )
  if (status === 'due-soon')
    return (
      <span className="rounded-full border border-[#F2A97E]/50 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">
        Due soon
      </span>
    )
  if (status === 'up-to-date')
    return (
      <span className="rounded-full border border-[#7BAE8A]/45 bg-[#EBF4EE] px-2.5 py-0.5 text-xs font-semibold text-[#2d5c3d]">
        Up to date
      </span>
    )
  return (
    <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-semibold text-[#8A9A8D]">
      Not recorded
    </span>
  )
}

function formatDate(value: string | null) {
  if (!value) return null
  const d = new Date(value + 'T12:00:00')
  if (isNaN(d.getTime())) return value
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

type ModalType = 'done' | 'snooze' | 'edit' | 'add' | null

export function PreventiveCareTab({ profileId, initialData }: Props) {
  const [items, setItems] = useState<PreventiveCareRow[]>(initialData)
  useEffect(() => {
    setItems(initialData)
  }, [initialData])
  const [activeModal, setActiveModal] = useState<ModalType>(null)
  const [selectedItem, setSelectedItem] = useState<PreventiveCareRow | null>(null)
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const [showUpToDate, setShowUpToDate] = useState(false)
  const [disclaimerDismissed, setDisclaimerDismissed] = useState(false)

  // Form state
  const [doneDate, setDoneDate] = useState('')
  const [snoozeDate, setSnoozeDate] = useState('')
  const [editCareType, setEditCareType] = useState('')
  const [editInterval, setEditInterval] = useState(12)
  const [editLastDone, setEditLastDone] = useState('')
  const [editProviderName, setEditProviderName] = useState('')
  const [editProviderPhone, setEditProviderPhone] = useState('')
  const [editProviderAddress, setEditProviderAddress] = useState('')
  const [editNotes, setEditNotes] = useState('')
  const modalRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!activeModal) {
      previousFocusRef.current?.focus()
      return
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const modal = modalRef.current
    if (!modal) return
    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    )
    focusable[0]?.focus()

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        closeModal()
        return
      }
      if (e.key !== 'Tab') return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (!first || !last) return
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault()
          last.focus()
        }
      } else if (document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }

    modal.addEventListener('keydown', handleKeyDown)
    return () => modal.removeEventListener('keydown', handleKeyDown)
  }, [activeModal])

  function showSuccess(msg: string) {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 4000)
  }

  function openDone(item: PreventiveCareRow) {
    setSelectedItem(item)
    setDoneDate(new Date().toISOString().slice(0, 10))
    setError(null)
    setActiveModal('done')
  }

  function openSnooze(item: PreventiveCareRow) {
    setSelectedItem(item)
    const d = new Date()
    d.setDate(d.getDate() + 30)
    setSnoozeDate(d.toISOString().slice(0, 10))
    setError(null)
    setActiveModal('snooze')
  }

  function openEdit(item: PreventiveCareRow) {
    setSelectedItem(item)
    setEditCareType(item.care_type)
    setEditInterval(item.recommended_interval_months)
    setEditLastDone(item.last_completed_date ?? '')
    setEditProviderName(item.provider_name ?? '')
    setEditProviderPhone(item.provider_phone ?? '')
    setEditProviderAddress(item.provider_address ?? '')
    setEditNotes(item.notes ?? '')
    setError(null)
    setActiveModal('edit')
  }

  function openAdd() {
    setSelectedItem(null)
    setEditCareType('')
    setEditInterval(12)
    setEditLastDone('')
    setEditProviderName('')
    setEditProviderPhone('')
    setEditProviderAddress('')
    setEditNotes('')
    setError(null)
    setActiveModal('add')
  }

  function closeModal() {
    setActiveModal(null)
    setSelectedItem(null)
    setError(null)
  }

  function handleMarkDone() {
    if (!selectedItem || !doneDate) return
    startTransition(async () => {
      const res = await markPreventiveCareDone(selectedItem.id, doneDate)
      if (res.error) { setError(res.error); return }
      setItems((prev) =>
        prev.map((i) =>
          i.id === selectedItem.id
            ? {
                ...i,
                last_completed_date: doneDate,
                next_due_date: (() => {
                  const d = new Date(doneDate + 'T12:00:00')
                  d.setMonth(d.getMonth() + i.recommended_interval_months)
                  return d.toISOString().slice(0, 10)
                })(),
                snoozed_until: null,
              }
            : i,
        ),
      )
      closeModal()
      showSuccess(`${selectedItem.care_type} marked as completed.`)
    })
  }

  function handleSnooze() {
    if (!selectedItem || !snoozeDate) return
    startTransition(async () => {
      const res = await snoozePreventiveCare(selectedItem.id, snoozeDate)
      if (res.error) { setError(res.error); return }
      setItems((prev) =>
        prev.map((i) =>
          i.id === selectedItem.id ? { ...i, snoozed_until: snoozeDate } : i,
        ),
      )
      closeModal()
      showSuccess(`Reminder snoozed until ${formatDate(snoozeDate)}.`)
    })
  }

  function handleUpsert() {
    if (!editCareType.trim()) { setError('Screening name is required.'); return }
    startTransition(async () => {
      const res = await upsertPreventiveCare({
        id: selectedItem?.id,
        profileId,
        careType: editCareType,
        recommendedIntervalMonths: editInterval,
        lastCompletedDate: editLastDone || null,
        providerName: editProviderName || null,
        providerPhone: editProviderPhone || null,
        providerAddress: editProviderAddress || null,
        notes: editNotes || null,
      })
      if (res.error) { setError(res.error); return }

      const nextDueDate = editLastDone
        ? (() => {
            const d = new Date(editLastDone + 'T12:00:00')
            d.setMonth(d.getMonth() + editInterval)
            return d.toISOString().slice(0, 10)
          })()
        : null

      if (selectedItem) {
        setItems((prev) =>
          prev.map((i) =>
            i.id === selectedItem.id
              ? {
                  ...i,
                  care_type: editCareType,
                  recommended_interval_months: editInterval,
                  last_completed_date: editLastDone || null,
                  next_due_date: nextDueDate,
                  provider_name: editProviderName || null,
                  provider_phone: editProviderPhone || null,
                  provider_address: editProviderAddress || null,
                  notes: editNotes || null,
                }
              : i,
          ),
        )
        showSuccess(`${editCareType} updated.`)
      } else {
        closeModal()
        window.location.reload()
        return
      }
      closeModal()
    })
  }

  function handleDelete(item: PreventiveCareRow) {
    if (!window.confirm(`Remove ${item.care_type} from preventive care?`)) return
    startTransition(async () => {
      const res = await deletePreventiveCare(item.id)
      if (res.error) { setError(res.error); return }
      setItems((prev) => prev.filter((i) => i.id !== item.id))
      showSuccess(`${item.care_type} removed.`)
    })
  }

  const inputClass =
    'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2'
  const labelClass = 'mb-1 block text-sm font-medium text-[#2d4a38]'

  return (
    <div>
      {/* Success toast */}
      {successMsg ? (
        <div className="mb-4 rounded-xl border border-[#7BAE8A]/40 bg-[#EBF4EE] px-4 py-3 text-sm font-medium text-[#2d5c3d]">
          ✓ {successMsg}
        </div>
      ) : null}

      {/* Medical disclaimer */}
      {!disclaimerDismissed ? (
        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#A89CC8]/40 bg-[#F3F0F9] px-5 py-4">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6B5FA0" strokeWidth="1.9" className="mt-0.5 shrink-0" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v4M12 16h.01" strokeLinecap="round" />
          </svg>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#4A3D7A]">For guidance only</p>
            <p className="mt-0.5 text-xs leading-relaxed text-[#6B5FA0]">
              These recommendations are general guidelines based on age and sex from USPSTF, CDC, and ACS sources. 
              They are not a substitute for personalized medical advice. Always consult your doctor or care team 
              before making health decisions.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDisclaimerDismissed(true)}
            aria-label="Dismiss disclaimer"
            className="shrink-0 rounded-full p-1 text-[#A89CC8] transition-colors hover:bg-[#E8E3F5] hover:text-[#6B5FA0]"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
              <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      ) : null}

      {/* Header row */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#5C6D5F]">
          Track recurring health screenings and get reminders when they are due.
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F2A97E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:opacity-95"
        >
          + Add screening
        </button>
      </div>

      {/* Screening cards */}
      {items.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
          <p className="text-[#5C6D5F]">No screenings added yet.</p>
          <button
            type="button"
            onClick={openAdd}
            className="mt-4 inline-flex rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
          >
            Add first screening
          </button>
        </div>
      ) : (() => {
        const needsAttention = items.filter((item) => {
          const s = getPreventiveCareStatus(item.next_due_date, item.snoozed_until)
          return s === 'overdue' || s === 'due-soon'
        })
        const upToDate = items.filter((item) => {
          const s = getPreventiveCareStatus(item.next_due_date, item.snoozed_until)
          return s !== 'overdue' && s !== 'due-soon'
        })

        function CardActions({ item }: { item: PreventiveCareRow }) {
          const [menuOpen, setMenuOpen] = useState(false)
          return (
            <div className="relative flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => openDone(item)}
                className="rounded-full border border-[#7BAE8A]/40 bg-white px-3 py-1.5 text-xs font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
              >
                Mark as done
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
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
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); openSnooze(item) }}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#5C6D5F] hover:bg-[#F3EEE8]"
                      >
                        Snooze
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); openEdit(item) }}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#5C6D5F] hover:bg-[#F3EEE8]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => { setMenuOpen(false); handleDelete(item) }}
                        className="w-full px-4 py-2.5 text-left text-sm text-[#9b4336] hover:bg-[#fdf4f2]"
                      >
                        Remove
                      </button>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          )
        }

        function ScreeningCard({ item, compact = false }: { item: PreventiveCareRow; compact?: boolean }) {
          const status = getPreventiveCareStatus(item.next_due_date, item.snoozed_until)
          return (
            <article className={`rounded-2xl border bg-white p-5 shadow-sm ${
              status === 'overdue' ? 'border-[#c45c4a]/30' :
              status === 'due-soon' ? 'border-[#F2A97E]/40' :
              'border-[#E8E0D8]'
            }`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg text-[#1A2E22]">{item.care_type}</h3>
                    <StatusBadge status={status} />
                    {item.snoozed_until ? (
                      <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs text-[#8A9A8D]">
                        Snoozed until {formatDate(item.snoozed_until)}
                      </span>
                    ) : null}
                  </div>
                  {!compact ? (
                    <dl className="mt-3 space-y-1 text-sm text-[#5C6D5F]">
                      <div className="flex gap-2">
                        <dt className="w-32 shrink-0">Last completed</dt>
                        <dd className="font-medium text-[#1A2E22]">
                          {formatDate(item.last_completed_date) ?? 'Not recorded'}
                        </dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-32 shrink-0">Recommended</dt>
                        <dd className="font-medium text-[#1A2E22]">
                          {item.recommended_interval_months >= 999
                            ? 'One time'
                            : item.recommended_interval_months < 12
                              ? `Every ${item.recommended_interval_months} months`
                              : item.recommended_interval_months === 12
                                ? 'Every year'
                                : `Every ${item.recommended_interval_months / 12} years`}
                        </dd>
                      </div>
                      <div className="flex gap-2">
                        <dt className="w-32 shrink-0">Next due</dt>
                        <dd className="font-medium text-[#1A2E22]">
                          {formatDate(item.next_due_date) ?? 'Set last completed date'}
                        </dd>
                      </div>
                      {item.provider_name ? (
                        <div className="flex gap-2">
                          <dt className="w-32 shrink-0">Provider</dt>
                          <dd className="font-medium text-[#1A2E22]">
                            {item.provider_name}
                            {item.provider_phone ? (
                              <a href={`tel:${item.provider_phone}`} className="ml-2 text-[#45785A] underline-offset-2 hover:underline">
                                {item.provider_phone}
                              </a>
                            ) : null}
                          </dd>
                        </div>
                      ) : null}
                      {item.provider_address ? (
                        <div className="flex gap-2">
                          <dt className="w-32 shrink-0">Address</dt>
                          <dd className="font-medium text-[#1A2E22]">{item.provider_address}</dd>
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
                        <dd className="text-xs text-[#B0BAB4]">
                          {item.notes?.startsWith('Source:')
                            ? item.notes.replace('Source: ', '')
                            : 'USPSTF · CDC · ACS'}
                        </dd>
                      </div>
                    </dl>
                  ) : (
                    <p className="mt-1 text-sm text-[#5C6D5F]">
                      Next due: {formatDate(item.next_due_date) ?? '—'} ·{' '}
                      {item.recommended_interval_months >= 999
                        ? 'One time'
                        : item.recommended_interval_months < 12
                          ? `Every ${item.recommended_interval_months} months`
                          : item.recommended_interval_months === 12
                            ? 'Every year'
                            : `Every ${item.recommended_interval_months / 12} years`}
                    </p>
                  )}
                </div>
                <CardActions item={item} />
              </div>

              {(status === 'overdue' || status === 'due-soon') && item.provider_name ? (
                <div className="mt-4 rounded-xl border border-[#F2A97E]/40 bg-[#FDF0E8] px-4 py-3">
                  <p className="text-sm text-[#8b4a24]">
                    <span className="font-semibold">Time to schedule!</span>{' '}
                    {item.provider_name} last saw this patient{' '}
                    {item.last_completed_date ? `on ${formatDate(item.last_completed_date)}` : 'at an unrecorded date'}.
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {item.provider_phone ? (
                      <a
                        href={`tel:${item.provider_phone}`}
                        className="inline-flex rounded-full bg-[#F2A97E] px-4 py-1.5 text-xs font-semibold text-white transition hover:opacity-90"
                      >
                        Call {item.provider_name}
                      </a>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => openSnooze(item)}
                      className="rounded-full border border-[#F2A97E]/50 bg-white px-4 py-1.5 text-xs font-semibold text-[#8b4a24] transition hover:bg-[#FDF0E8]"
                    >
                      Remind me later
                    </button>
                  </div>
                </div>
              ) : null}
            </article>
          )
        }

        return (
          <div className="space-y-6">
            {/* Needs attention section */}
            {needsAttention.length > 0 ? (
              <div>
                <div className="mb-3 flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#c45c4a] text-[10px] font-bold text-white">
                    {needsAttention.length}
                  </span>
                  <h2 className="text-sm font-semibold text-[#1A2E22]">Needs attention</h2>
                </div>
                <div className="space-y-3">
                  {needsAttention.map((item) => (
                    <ScreeningCard key={item.id} item={item} compact={false} />
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-[#7BAE8A]/30 bg-[#EBF4EE] px-5 py-4">
                <p className="text-sm font-semibold text-[#2d5c3d]">✓ All screenings are up to date</p>
                <p className="mt-0.5 text-xs text-[#4A7A5C]">Nothing needs attention right now.</p>
              </div>
            )}

            {/* Up to date section */}
            {upToDate.length > 0 ? (
              <div>
                <button
                  type="button"
                  onClick={() => setShowUpToDate((v) => !v)}
                  className="flex w-full items-center justify-between rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]"
                >
                  <span className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#EBF4EE] text-[10px] font-bold text-[#2d5c3d]">
                      {upToDate.length}
                    </span>
                    Up to date
                  </span>
                  <svg
                    width="14" height="14" viewBox="0 0 24 24" fill="none"
                    stroke="currentColor" strokeWidth="2.25" strokeLinecap="round"
                    className={`transition-transform ${showUpToDate ? 'rotate-180' : ''}`}
                    aria-hidden
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
                {showUpToDate ? (
                  <div className="mt-3 space-y-3">
                    {upToDate.map((item) => (
                      <ScreeningCard key={item.id} item={item} compact={true} />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        )
      })()}

      {/* Mark as done modal */}
      {activeModal === 'done' && selectedItem ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={closeModal} aria-hidden />
          <div ref={modalRef} className="relative w-full max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
            <h2 className="font-display text-xl text-[#1A2E22]">Mark as completed</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">{selectedItem.care_type}</p>
            <div className="mt-5">
              <label className={labelClass} htmlFor="done-date">Date completed</label>
              <input
                id="done-date"
                type="date"
                value={doneDate}
                onChange={(e) => setDoneDate(e.target.value)}
                className={inputClass}
              />
            </div>
            {error ? <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={closeModal} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
              <button type="button" onClick={handleMarkDone} disabled={isPending || !doneDate} className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60">{isPending ? 'Saving...' : 'Confirm'}</button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Snooze modal */}
      {activeModal === 'snooze' && selectedItem ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={closeModal} aria-hidden />
          <div ref={modalRef} className="relative w-full max-w-sm rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl">
            <h2 className="font-display text-xl text-[#1A2E22]">Remind me later</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">When should we remind you about {selectedItem.care_type}?</p>
            <div className="mt-5">
              <label className={labelClass} htmlFor="snooze-date">Remind me on</label>
              <input
                id="snooze-date"
                type="date"
                value={snoozeDate}
                onChange={(e) => setSnoozeDate(e.target.value)}
                className={inputClass}
              />
            </div>
            {error ? <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={closeModal} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
              <button type="button" onClick={handleSnooze} disabled={isPending || !snoozeDate} className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60">{isPending ? 'Saving...' : 'Snooze'}</button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Edit / Add modal */}
      {(activeModal === 'edit' || activeModal === 'add') ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={closeModal} aria-hidden />
          <div ref={modalRef} className="relative w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl overflow-y-auto max-h-[90vh]">
            <h2 className="font-display text-xl text-[#1A2E22]">
              {activeModal === 'add' ? 'Add screening' : `Edit ${selectedItem?.care_type}`}
            </h2>
            <div className="mt-5 space-y-4">
              <div>
                <label className={labelClass} htmlFor="edit-care-type">Screening name</label>
                <input id="edit-care-type" value={editCareType} onChange={(e) => setEditCareType(e.target.value)} className={inputClass} placeholder="e.g. Eye exam" />
              </div>
              <div>
                <label className={labelClass} htmlFor="edit-interval">Recommended interval (months)</label>
                <input id="edit-interval" type="number" min={1} max={240} value={editInterval} onChange={(e) => setEditInterval(Number(e.target.value))} className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="edit-last-done">Last completed date</label>
                <input id="edit-last-done" type="date" value={editLastDone} onChange={(e) => setEditLastDone(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass} htmlFor="edit-provider-name">Provider name</label>
                <input id="edit-provider-name" value={editProviderName} onChange={(e) => setEditProviderName(e.target.value)} className={inputClass} placeholder="e.g. Dr. Smith" />
              </div>
              <div>
                <label className={labelClass} htmlFor="edit-provider-phone">Provider phone</label>
                <input id="edit-provider-phone" type="tel" value={editProviderPhone} onChange={(e) => setEditProviderPhone(e.target.value)} className={inputClass} placeholder="e.g. (555) 123-4567" />
              </div>
              <div>
                <label className={labelClass} htmlFor="edit-provider-address">Provider address</label>
                <input id="edit-provider-address" value={editProviderAddress} onChange={(e) => setEditProviderAddress(e.target.value)} className={inputClass} placeholder="e.g. 123 Main St" />
              </div>
              <div>
                <label className={labelClass} htmlFor="edit-notes">Notes</label>
                <textarea id="edit-notes" rows={3} value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className={inputClass} placeholder="Any additional notes..." />
              </div>
            </div>
            {error ? <p className="mt-3 rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-2 text-sm text-[#7a3d32]">{error}</p> : null}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={closeModal} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
              <button type="button" onClick={handleUpsert} disabled={isPending} className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60">{isPending ? 'Saving...' : activeModal === 'add' ? 'Add screening' : 'Save changes'}</button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
