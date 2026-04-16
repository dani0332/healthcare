'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

type Props = {
  profileId: string | null
  userEmail: string | null
  userInitials: string
}

function withProfile(path: string, profileId: string | null) {
  if (!profileId) return '/dashboard'
  return `${path}?profileId=${encodeURIComponent(profileId)}`
}

function isActive(pathname: string, href: string) {
  const base = href.split('?')[0]
  if (base === '/dashboard') return pathname === '/dashboard' || pathname === '/'
  if (base === '/medications') return pathname.startsWith('/medications')
  if (base === '/vitals') return pathname === '/vitals' || pathname.startsWith('/vitals/')
  return pathname === base || pathname.startsWith(`${base}/`)
}

export function MobileNav({ profileId, userEmail, userInitials }: Props) {
  const [mounted, setMounted] = useState(false)
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [isVisible, setIsVisible] = useState(false)
  const pathname = usePathname()
  const closeTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setMounted(true), 0)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current != null) {
        window.clearTimeout(closeTimerRef.current)
      }
    }
  }, [])

  const openMenu = useCallback(() => {
    if (closeTimerRef.current != null) {
      window.clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    setIsMenuOpen(true)
    window.requestAnimationFrame(() => setIsVisible(true))
  }, [])

  const closeMenu = useCallback(() => {
    setIsVisible(false)
    if (closeTimerRef.current != null) {
      window.clearTimeout(closeTimerRef.current)
    }
    closeTimerRef.current = window.setTimeout(() => {
      setIsMenuOpen(false)
      closeTimerRef.current = null
    }, 200)
  }, [])

  useEffect(() => {
    if (!isMenuOpen) return
    const timer = window.setTimeout(() => closeMenu(), 0)
    return () => window.clearTimeout(timer)
  }, [pathname, isMenuOpen, closeMenu])

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeMenu()
      }
    }

    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [closeMenu])

  const links = [
    { label: 'Dashboard', href: '/dashboard' },
    { label: 'Medications', href: withProfile('/medications', profileId) },
    { label: 'Health Vitals', href: withProfile('/vitals', profileId) },
    { label: 'Appointments', href: withProfile('/appointments', profileId) },
    { label: 'Documents', href: withProfile('/documents', profileId) },
    { label: 'Care Circle', href: withProfile('/circle', profileId) },
    { label: 'Notes', href: withProfile('/notes', profileId) },
    { label: 'Daily Check-in', href: withProfile('/checkin', profileId) },
    { label: 'Symptoms', href: withProfile('/symptoms', profileId) },
    { label: 'Bills', href: withProfile('/bills', profileId) },
    { label: 'Ask AI', href: withProfile('/ask', profileId) },
  ]

  return (
    <>
      <button
        type="button"
        className="md:hidden inline-flex h-11 w-11 items-center justify-center rounded-lg text-white transition-all duration-200 hover:bg-white/10"
        aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={isMenuOpen}
        onClick={() => {
          if (isMenuOpen) {
            closeMenu()
          } else {
            openMenu()
          }
        }}
      >
        <span className="relative h-5 w-6" aria-hidden>
          <span
            className="absolute left-0 top-0.5 block h-0.5 w-6 bg-white transition-all duration-200"
            style={{ transform: isMenuOpen ? 'translateY(8px) rotate(45deg)' : 'none' }}
          />
          <span
            className="absolute left-0 top-2.5 block h-0.5 w-6 bg-white transition-all duration-200"
            style={{ opacity: isMenuOpen ? 0 : 1 }}
          />
          <span
            className="absolute left-0 top-4.5 block h-0.5 w-6 bg-white transition-all duration-200"
            style={{ transform: isMenuOpen ? 'translateY(-8px) rotate(-45deg)' : 'none' }}
          />
        </span>
      </button>

      {mounted && isMenuOpen
        ? createPortal(
            <>
              <div
                onClick={closeMenu}
                style={{
                  position: 'fixed',
                  inset: 0,
                  zIndex: 9998,
                  backgroundColor: 'rgba(0,0,0,0.5)',
                }}
                aria-hidden
              />
              <aside
                style={{
                  position: 'fixed',
                  top: 0,
                  left: 0,
                  bottom: 0,
                  width: '280px',
                  zIndex: 9999,
                  backgroundColor: '#1A2E22',
                  transform: isVisible ? 'translateX(0)' : 'translateX(-100%)',
                  transition: 'transform 200ms ease',
                  display: 'flex',
                  flexDirection: 'column',
                  color: 'white',
                }}
              >
                <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
                  <Link href="/dashboard" className="font-display text-xl tracking-[-0.02em]" onClick={closeMenu}>
                    <span className="font-semibold text-[#7BAE8A]">Kin</span>
                    <span className="font-normal text-white">Care</span>
                  </Link>
                  <button
                    type="button"
                    onClick={closeMenu}
                    className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-white transition-all duration-200 hover:bg-white/10"
                    aria-label="Close navigation menu"
                  >
                    <span className="text-2xl leading-none">×</span>
                  </button>
                </div>

                <nav className="flex-1 space-y-1 px-3 py-4">
                  {links.map((link) => {
                    const active = isActive(pathname ?? '', link.href)
                    return (
                      <Link
                        key={link.label}
                        href={link.href}
                        onClick={closeMenu}
                        className={`block rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 ${
                          active
                            ? 'bg-[#7BAE8A]/20 text-[#7BAE8A]'
                            : 'text-white/70 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        {link.label}
                      </Link>
                    )
                  })}
                </nav>

                <div className="mt-auto border-t border-white/10 p-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-xs font-semibold text-white">
                      {userInitials}
                    </div>
                    <p className="truncate text-xs text-white/70">{userEmail ?? 'Signed in'}</p>
                  </div>
                </div>
              </aside>
            </>,
            document.body,
          )
        : null}
    </>
  )
}
