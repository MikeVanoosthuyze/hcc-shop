'use client'

import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { useTranslations, useLocale } from 'next-intl'
import { useRouter, usePathname } from '@/i18n/navigation'
import { Link } from '@/i18n/navigation'
import { Menu, X, ArrowRight } from 'lucide-react'

const INSTAGRAM_URL = 'https://www.instagram.com/hombrescc/'

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  )
}

export function MobileNav() {
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const t = useTranslations('Header')
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()

  useEffect(() => {
    setMounted(true)
  }, [])

  // Lock body scroll + ESC to close
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open])

  const items = [
    { href: '/shop', num: '01', label: t('shop') },
    { href: '/calendar', num: '02', label: t('calendar') },
  ] as const

  function switchLocale(target: 'nl' | 'en') {
    router.replace(pathname, { locale: target })
    setOpen(false)
  }

  const overlay = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-100 md:hidden bg-hcc-bg flex flex-col h-svh w-screen"
      style={{ animation: 'hcc-fade-in 220ms ease-out both' }}
    >
      {/* Top bar — mirrors header positioning */}
      <div className="border-b border-hcc-border shrink-0">
        <div className="px-4 h-14 flex items-center justify-between">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="font-bold tracking-widest uppercase text-hcc-text text-sm"
          >
            ////HCC
          </Link>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close menu"
            className="p-2 -mr-2 text-hcc-text hover:text-hcc-accent transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>
      </div>

      {/* Nav items fill remaining space */}
      <nav className="flex-1 min-h-0 overflow-y-auto px-4 py-6">
        <ul>
          {items.map((item, i) => (
            <li
              key={item.href}
              style={{
                animation: `hcc-nav-in 380ms cubic-bezier(0.16,1,0.3,1) ${
                  i * 70 + 80
                }ms both`,
              }}
            >
              <Link
                href={item.href}
                onClick={() => setOpen(false)}
                className="group flex items-center gap-4 py-5 border-b border-hcc-border text-hcc-text"
              >
                <span className="font-mono text-xs tracking-widest text-hcc-accent w-10 shrink-0">
                  ////{item.num}
                </span>
                <span className="flex-1 text-3xl font-black uppercase tracking-widest">
                  {item.label}
                </span>
                <ArrowRight className="w-5 h-5 text-hcc-muted group-hover:text-hcc-accent group-hover:translate-x-1 transition-all shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {/* Bottom — locale + Instagram */}
      <div className="border-t border-hcc-border px-4 py-5 space-y-4 shrink-0">
        <div className="flex items-center gap-3">
          <span className="hcc-label text-hcc-muted">Language</span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => switchLocale('nl')}
              className={`px-3 py-1 text-xs font-bold uppercase tracking-widest rounded transition-colors ${
                locale === 'nl'
                  ? 'bg-hcc-accent text-hcc-bg'
                  : 'text-hcc-muted hover:text-hcc-text'
              }`}
            >
              NL
            </button>
            <button
              type="button"
              onClick={() => switchLocale('en')}
              className={`px-3 py-1 text-xs font-bold uppercase tracking-widest rounded transition-colors ${
                locale === 'en'
                  ? 'bg-hcc-accent text-hcc-bg'
                  : 'text-hcc-muted hover:text-hcc-text'
              }`}
            >
              EN
            </button>
          </div>
        </div>
        <a
          href={INSTAGRAM_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-3 rounded-xl border border-hcc-border bg-hcc-surface hover:border-hcc-accent/60 hover:bg-hcc-elevated transition-colors px-4 py-3"
        >
          <span className="rounded-full bg-hcc-accent/15 text-hcc-accent p-2">
            <InstagramIcon className="w-4 h-4" />
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-sm font-bold text-hcc-text">@hombrescc</span>
            <span className="text-[11px] uppercase tracking-widest text-hcc-muted">
              Follow on Instagram
            </span>
          </span>
        </a>
      </div>
    </div>
  )

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open menu"
        aria-expanded={open}
        className="md:hidden p-2 -mr-2 text-hcc-text hover:text-hcc-accent transition-colors"
      >
        <Menu className="w-6 h-6" />
      </button>

      {mounted && open && createPortal(overlay, document.body)}
    </>
  )
}
