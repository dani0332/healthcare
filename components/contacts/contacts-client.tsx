'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import {
  type ContactRow,
  deleteContact,
  toggleFavorite,
} from '@/app/actions/contacts'
import { type ContactCategory, CATEGORY_LABELS, CATEGORY_COLORS } from '@/lib/contacts-utils'
import { ContactForm } from '@/components/contacts/contact-form'

type Props = {
  initialContacts: ContactRow[]
  profiles: { id: string; full_name: string }[]
  initialProfileFilter: string | null
  initialCategoryFilter: ContactCategory | null
}

const CATEGORIES: (ContactCategory | null)[] = [null, 'medical', 'care_circle', 'legal', 'general']

function CategoryBadge({ category }: { category: ContactCategory }) {
  const colors = CATEGORY_COLORS[category]
  return (
    <span
      className="rounded-full px-2.5 py-0.5 text-xs font-semibold"
      style={{ backgroundColor: colors.bg, color: colors.text, border: `1px solid ${colors.border}` }}
    >
      {CATEGORY_LABELS[category]}
    </span>
  )
}

function ContactCard({
  contact,
  onEdit,
  onDelete,
  onToggleFavorite,
}: {
  contact: ContactRow
  onEdit: (c: ContactRow) => void
  onDelete: (id: string) => void
  onToggleFavorite: (id: string, val: boolean) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const fullName = [contact.first_name, contact.last_name].filter(Boolean).join(' ')

  return (
    <article className="rounded-2xl border border-[#E8E0D8] bg-white shadow-sm transition-all duration-200">
      <div
        className="flex cursor-pointer items-start justify-between gap-3 p-5"
        onClick={() => setExpanded((v) => !v)}
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {contact.is_favorite ? (
              <span className="text-[#E8B86D]" aria-label="Favorite">★</span>
            ) : null}
            <h3 className="font-display text-lg font-medium text-[#1A2E22]">{fullName}</h3>
            <CategoryBadge category={contact.category} />
          </div>
          {contact.title || contact.organization ? (
            <p className="mt-1 text-sm text-[#5C6D5F]">
              {[contact.title, contact.organization].filter(Boolean).join(' · ')}
            </p>
          ) : null}
          {contact.phone ? (
            <a href={`tel:${contact.phone}`} onClick={(e) => e.stopPropagation()} className="mt-1 block text-sm font-medium text-[#45785A] hover:underline">
              {contact.phone}
            </a>
          ) : null}
          {contact.email ? (
            <a href={`mailto:${contact.email}`} onClick={(e) => e.stopPropagation()} className="mt-0.5 block text-sm text-[#5C6D5F] hover:underline">
              {contact.email}
            </a>
          ) : null}
        </div>
        <span className={`text-[#8A9A8D] transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden>▼</span>
      </div>

      {expanded ? (
        <div className="border-t border-[#E8E0D8] px-5 pb-5 pt-4">
          <dl className="space-y-2 text-sm">
            {contact.phone_alt ? (
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-[#8A9A8D]">Alt phone</dt><dd><a href={`tel:${contact.phone_alt}`} className="text-[#45785A] hover:underline">{contact.phone_alt}</a></dd></div>
            ) : null}
            {contact.address ? (
              <div className="flex gap-2">
                <dt className="w-28 shrink-0 text-[#8A9A8D]">Address</dt>
                <dd className="text-[#1A2E22]">
                  {contact.address}
                  {contact.city || contact.state || contact.zip ? (
                    <span className="block">{[contact.city, contact.state, contact.zip].filter(Boolean).join(', ')}</span>
                  ) : null}
                </dd>
              </div>
            ) : null}
            {contact.notes ? (
              <div className="flex gap-2"><dt className="w-28 shrink-0 text-[#8A9A8D]">Notes</dt><dd className="text-[#5C6D5F]">{contact.notes}</dd></div>
            ) : null}
          </dl>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onToggleFavorite(contact.id, !contact.is_favorite)}
              className="rounded-full border border-[#E8B86D]/50 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b6a18] hover:bg-[#FEF7E8] transition-colors"
            >
              {contact.is_favorite ? '★ Unfavorite' : '☆ Favorite'}
            </button>
            <button
              type="button"
              onClick={() => onEdit(contact)}
              className="rounded-full border border-[#E8E0D8] bg-white px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] hover:bg-[#F3EEE8] transition-colors"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onDelete(contact.id)}
              className="rounded-full border border-[#c45c4a]/30 bg-white px-3 py-1.5 text-xs font-semibold text-[#9b4336] hover:bg-[#fdf4f2] transition-colors"
            >
              Delete
            </button>
          </div>
        </div>
      ) : null}
    </article>
  )
}

export function ContactsClient({
  initialContacts,
  profiles,
  initialProfileFilter,
  initialCategoryFilter,
}: Props) {
  const [contacts, setContacts] = useState<ContactRow[]>(initialContacts)
  const [categoryFilter, setCategoryFilter] = useState<ContactCategory | null>(initialCategoryFilter)
  const [profileFilter, setProfileFilter] = useState<string>(initialProfileFilter ?? '')
  const [showForm, setShowForm] = useState(false)
  const [editingContact, setEditingContact] = useState<ContactRow | null>(null)
  const [isPending, startTransition] = useTransition()
  const [successMsg, setSuccessMsg] = useState<string | null>(null)
  const modalRef = useRef<HTMLDivElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!showForm) {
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
        setShowForm(false)
        setEditingContact(null)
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
  }, [showForm])

  function showSuccess(msg: string) {
    setSuccessMsg(msg)
    setTimeout(() => setSuccessMsg(null), 3000)
  }

  const filtered = contacts.filter((c) => {
    if (categoryFilter && c.category !== categoryFilter) return false
    if (profileFilter && c.profile_id !== profileFilter) return false
    return true
  })

  function handleSaved(id: string) {
    setShowForm(false)
    setEditingContact(null)
    showSuccess(editingContact ? 'Contact updated.' : 'Contact added.')
    window.location.reload()
  }

  function handleEdit(contact: ContactRow) {
    setEditingContact(contact)
    setShowForm(true)
  }

  function handleDelete(id: string) {
    if (!window.confirm('Delete this contact?')) return
    startTransition(async () => {
      const res = await deleteContact(id)
      if (res.error) { alert(res.error); return }
      setContacts((prev) => prev.filter((c) => c.id !== id))
      showSuccess('Contact deleted.')
    })
  }

  function handleToggleFavorite(id: string, val: boolean) {
    startTransition(async () => {
      const res = await toggleFavorite(id, val)
      if (res.error) return
      setContacts((prev) =>
        prev.map((c) => c.id === id ? { ...c, is_favorite: val } : c)
          .sort((a, b) => {
            if (a.is_favorite === b.is_favorite) return a.first_name.localeCompare(b.first_name)
            return a.is_favorite ? -1 : 1
          })
      )
    })
  }

  return (
    <div>
      {successMsg ? (
        <div className="mb-4 rounded-xl border border-[#7BAE8A]/40 bg-[#EBF4EE] px-4 py-3 text-sm font-medium text-[#2d5c3d]">
          ✓ {successMsg}
        </div>
      ) : null}

      {/* Filters + Add button */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat ?? 'all'}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                categoryFilter === cat
                  ? 'bg-[#1A2E22] text-white'
                  : 'border border-[#E8E0D8] bg-white text-[#5C6D5F] hover:bg-[#F3EEE8]'
              }`}
            >
              {cat ? CATEGORY_LABELS[cat] : 'All'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => { setEditingContact(null); setShowForm(true) }}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-[#F2A97E] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-px hover:opacity-95"
        >
          + Add contact
        </button>
      </div>

      {/* Profile filter */}
      {profiles.length > 1 ? (
        <div className="mb-5">
          <label htmlFor="contacts-profile-filter" className="sr-only">
            Filter by profile
          </label>
          <select
            id="contacts-profile-filter"
            value={profileFilter}
            onChange={(e) => setProfileFilter(e.target.value)}
            className="rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
          >
            <option value="">All profiles</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>{p.full_name}</option>
            ))}
          </select>
        </div>
      ) : null}

      {/* Contact list */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center">
          <p className="text-[#5C6D5F]">No contacts yet.</p>
          <button
            type="button"
            onClick={() => { setEditingContact(null); setShowForm(true) }}
            className="mt-4 inline-flex rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#4A7A5C]"
          >
            Add first contact
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((contact) => (
            <ContactCard
              key={contact.id}
              contact={contact}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onToggleFavorite={handleToggleFavorite}
            />
          ))}
        </div>
      )}

      {/* Add/Edit modal */}
      {showForm ? (
        <div role="dialog" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/30 backdrop-blur-sm" onClick={() => { setShowForm(false); setEditingContact(null) }} aria-hidden />
          <div ref={modalRef} className="relative w-full max-w-2xl rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-xl overflow-y-auto max-h-[90vh]">
            <h2 className="font-display text-xl text-[#1A2E22] mb-5">
              {editingContact ? 'Edit contact' : 'Add contact'}
            </h2>
            <ContactForm
              profiles={profiles}
              initialValues={editingContact ?? undefined}
              onSaved={handleSaved}
              onCancel={() => { setShowForm(false); setEditingContact(null) }}
            />
          </div>
        </div>
      ) : null}
    </div>
  )
}
