import { getTranslations } from 'next-intl/server'
import { ArrowRight } from 'lucide-react'
import { Link } from '@/i18n/navigation'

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

export async function Footer() {
  const t = await getTranslations('Footer')
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-hcc-border bg-hcc-bg text-hcc-text">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-14 md:py-16">

        {/* Top: brand + nav + social */}
        <div className="grid grid-cols-1 md:grid-cols-[1.5fr_1fr_1fr] gap-10 md:gap-12 mb-12">

          {/* Brand */}
          <div>
            <Link
              href="/"
              className="inline-block font-black tracking-widest uppercase text-2xl text-hcc-text hover:text-hcc-accent transition-colors"
            >
              ////HCC
            </Link>
            <p className="hcc-label mt-3">{t('tagline')}</p>
          </div>

          {/* Navigate */}
          <nav>
            <p className="hcc-label mb-4 text-hcc-accent">{t('navigateHeading')}</p>
            <ul className="space-y-2.5">
              <li>
                <Link href="/" className="text-sm text-hcc-text hover:text-hcc-accent transition-colors">
                  {t('navHome')}
                </Link>
              </li>
              <li>
                <Link href="/shop" className="text-sm text-hcc-text hover:text-hcc-accent transition-colors">
                  {t('navShop')}
                </Link>
              </li>
              <li>
                <Link href="/calendar" className="text-sm text-hcc-text hover:text-hcc-accent transition-colors">
                  {t('navCalendar')}
                </Link>
              </li>
            </ul>
          </nav>

          {/* Follow */}
          <div>
            <p className="hcc-label mb-4 text-hcc-accent">{t('followHeading')}</p>
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-3 rounded-xl border border-hcc-border bg-hcc-surface hover:border-hcc-accent/60 hover:bg-hcc-elevated transition-colors px-4 py-3"
            >
              <span className="rounded-full bg-hcc-accent/15 text-hcc-accent p-2">
                <InstagramIcon className="w-4 h-4" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-bold text-hcc-text">{t('instagramHandle')}</span>
                <span className="text-[11px] uppercase tracking-widest text-hcc-muted">
                  {t('instagramCta')}
                </span>
              </span>
              <ArrowRight className="w-4 h-4 text-hcc-muted group-hover:text-hcc-accent group-hover:translate-x-0.5 transition-all" />
            </a>
          </div>
        </div>

        {/* Bottom: meta line */}
        <div className="border-t border-hcc-border pt-6 flex flex-col-reverse sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs text-hcc-muted">
            {t('copyright', { year })}
          </p>
          <div className="flex items-center gap-4 text-[11px] uppercase tracking-widest text-hcc-muted">
            <span>{t('manufactured')}</span>
            <span className="text-hcc-border">·</span>
            <a
              href="/admin/login"
              className="hover:text-hcc-accent transition-colors"
            >
              {t('adminLink')}
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}
