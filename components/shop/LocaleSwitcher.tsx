'use client'

import { useLocale } from 'next-intl'
import { useRouter, usePathname } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { cn } from '@/lib/utils'

export function LocaleSwitcher() {
  const locale = useLocale()
  const router = useRouter()
  const pathname = usePathname()

  return (
    <div className="flex items-center gap-1 border border-hcc-border rounded-full px-1 py-0.5">
      {routing.locales.map((loc) => (
        <button
          key={loc}
          onClick={() => router.replace(pathname, { locale: loc })}
          className={cn(
            'text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded-full transition-colors',
            loc === locale
              ? 'bg-hcc-accent text-hcc-bg'
              : 'text-hcc-muted hover:text-hcc-text'
          )}
        >
          {loc}
        </button>
      ))}
    </div>
  )
}
