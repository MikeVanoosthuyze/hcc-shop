'use client'

import { useLocale } from 'next-intl'
import { useRouter } from 'next/navigation'
import { cn } from '@/lib/utils'

const locales = ['nl', 'en'] as const

export function AdminLocaleSwitcher() {
  const locale = useLocale()
  const router = useRouter()

  const switchLocale = (newLocale: string) => {
    document.cookie = `admin_locale=${newLocale}; path=/admin; max-age=31536000; SameSite=Lax`
    router.refresh()
  }

  return (
    <div className="flex items-center gap-1 border border-[#2a2a2a] rounded-full px-1 py-0.5">
      {locales.map(loc => (
        <button
          key={loc}
          onClick={() => switchLocale(loc)}
          className={cn(
            'text-xs font-bold uppercase tracking-wide px-2 py-0.5 rounded-full transition-colors',
            loc === locale
              ? 'bg-[#e8a0a0] text-[#0a0a0a]'
              : 'text-[#555] hover:text-[#888]'
          )}
        >
          {loc}
        </button>
      ))}
    </div>
  )
}
