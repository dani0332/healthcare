'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { createPortal } from 'react-dom'
import { signOut } from "@/app/actions/auth";

type Props = {
  profileId: string | null
  isAdmin?: boolean
  unreadFeedCount?: number
}

function withProfile(path: string, profileId: string | null) {
  if (!profileId) return '/dashboard'
  return `${path}?profileId=${encodeURIComponent(profileId)}`
}

function isActive(pathname: string, href: string) {
  const base = href.split('?')[0]
  if (base === '/dashboard') return pathname === '/dashboard' || pathname === '/'
  if (base === '/medications') return pathname.startsWith('/medications')
  if (base === '/appointments') return pathname.startsWith('/appointments')
  return pathname === base || pathname.startsWith(`${base}/`)
}

export function MobileNav({
  profileId,
  isAdmin,
  unreadFeedCount = 0,
}: Props) {
  const [mounted, setMounted] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const pathname = usePathname()

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    setMoreOpen(false)
  }, [pathname])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMoreOpen(false)
      }
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [])

  const tabs = [
    { label: 'Home', href: '/dashboard', icon: 'home' as const },
    { label: 'Medications', href: '/medications', icon: 'pill' as const },
    { label: 'Calendar', href: '/appointments', icon: 'calendar' as const },
  ]

  const emergencyHref = '/qr-card'
  const drawerItems = useMemo(
    () => [
      { label: 'Search', href: '/search', icon: '🔍' },
      { label: 'Guide', href: '/resources', icon: '📚' },
      { label: 'Vitals', href: withProfile('/vitals', profileId), icon: '🫀' },
      { label: 'Documents', href: withProfile('/documents', profileId), icon: '📄' },
      { label: 'Care Feed', href: withProfile('/care-feed', profileId), icon: '🗒️' },
      { label: 'Bills', href: withProfile('/bills', profileId), icon: '🧾' },
      { label: 'Contacts', href: '/contacts', icon: '👤' },
      { label: 'Settings', href: '/settings', icon: '⚙️' },
      { label: 'AI Ask', href: withProfile('/ask', profileId), icon: '✨' },
      { label: 'Emergency Card', href: emergencyHref, icon: '🚨', emergency: true },
      ...(isAdmin ? [{ label: 'Admin', href: '/admin', icon: '🛡️' }] : []),
    ],
    [profileId, emergencyHref, isAdmin],
  )

  const isMoreActive = drawerItems.some((item) => {
    const base = item.href.split('?')[0].split('#')[0]
    if (base === '/dashboard') return pathname === '/dashboard' || pathname === '/'
    return pathname === base || pathname.startsWith(`${base}/`)
  })

  function renderTabIcon(kind: 'home' | 'pill' | 'calendar' | 'more') {
    if (kind === 'home') {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-5v-7H10v7H5a1 1 0 0 1-1-1v-8.5z" strokeLinejoin="round" />
        </svg>
      )
    }
    if (kind === 'pill') {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <rect x="3" y="8" width="18" height="8" rx="4" />
          <path d="M8 8l8 8" />
        </svg>
      )
    }
    if (kind === 'calendar') {
      return (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 11h16" />
        </svg>
      )
    }
    return (
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
        <circle cx="6" cy="6" r="1.5" />
        <circle cx="12" cy="6" r="1.5" />
        <circle cx="18" cy="6" r="1.5" />
        <circle cx="6" cy="12" r="1.5" />
        <circle cx="12" cy="12" r="1.5" />
        <circle cx="18" cy="12" r="1.5" />
        <circle cx="6" cy="18" r="1.5" />
        <circle cx="12" cy="18" r="1.5" />
        <circle cx="18" cy="18" r="1.5" />
      </svg>
    )
  }

  return (
    <>
      <nav
        className="fixed bottom-0 left-0 right-0 z-50 block h-16 border-t border-[#E8E0D8] bg-white shadow-[0_-1px_0_0_#E8E0D8] md:hidden"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
        aria-label="Mobile primary navigation"
      >
        <div className="flex h-full items-stretch">
          {tabs.map((tab) => {
            const active = isActive(pathname ?? '', tab.href)
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 py-2 ${
                  active ? 'text-[#4A7A5C]' : 'text-[#5C6D5F]/60'
                }`}
              >
                {renderTabIcon(tab.icon)}
                <span className="text-[10px] font-medium">{tab.label}</span>
                <span className={`h-1 w-1 rounded-full ${active ? 'bg-[#7BAE8A]' : 'bg-transparent'}`} aria-hidden />
              </Link>
            )
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className={`flex flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 py-2 ${
              isMoreActive ? 'text-[#4A7A5C]' : 'text-[#5C6D5F]/60'
            }`}
            aria-expanded={moreOpen}
            aria-label="Open more navigation"
          >
            <span className="relative">
              {renderTabIcon('more')}
              <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-[#F2A97E]" aria-hidden />
            </span>
            <span className="text-[10px] font-medium">More</span>
            <span className={`h-1 w-1 rounded-full ${isMoreActive ? 'bg-[#7BAE8A]' : 'bg-transparent'}`} aria-hidden />
          </button>
        </div>
      </nav>

      {mounted && moreOpen
        ? createPortal(
            <>
              <div
                onClick={() => setMoreOpen(false)}
                className="fixed inset-0 z-40 bg-black/40 md:hidden"
                aria-hidden
              />
              <aside
                className="fixed bottom-0 left-0 right-0 z-50 rounded-t-2xl bg-white shadow-xl md:hidden"
                style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
              >
                <div className="mx-auto mt-3 mb-4 h-1 w-10 rounded-full bg-[#E8E0D8]" />
                <div className="grid grid-cols-2 gap-3 px-4">
                  {drawerItems.map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMoreOpen(false)}
                      className={`relative flex flex-col items-center gap-2 rounded-xl border p-4 text-center ${
                        item.emergency
                          ? 'border-[#F2A97E]/40 bg-[#FDF3EC]'
                          : 'border-[#E8E0D8] bg-white'
                      }`}
                    >
                      {item.label === 'Care Feed' && unreadFeedCount > 0 ? (
                        <span className="absolute right-1 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#7BAE8A] px-1 text-[10px] font-semibold text-white">
                          {unreadFeedCount > 9 ? '9+' : unreadFeedCount}
                        </span>
                      ) : null}
                      <span aria-hidden>{item.icon}</span>
                      <span className={`text-xs ${item.emergency ? 'text-[#C47A3A]' : 'text-[#1A2E22]'}`}>
                        {item.label}
                      </span>
                    </Link>
                  ))}
                </div>
                <div className="mt-4 px-4 pb-2">
                  <form action={signOut}>
                    <button
                      type="submit"
                      className="w-full rounded-xl border border-[#E8E0D8] bg-white py-3 text-sm font-semibold text-[#A32D2D] hover:bg-[#FDF0F0] transition-colors"
                    >
                      Sign out
                    </button>
                  </form>
                </div>
                <div className="px-4 pb-2">
                  <button
                    type="button"
                    onClick={() => setMoreOpen(false)}
                    className="mt-4 mb-2 block w-full text-center text-xs text-[#5C6D5F]"
                  >
                    ✕ Close
                  </button>
                </div>
              </aside>
            </>,
            document.body,
          )
        : null}
    </>
  )
}
