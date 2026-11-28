import Link from 'next/link'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { cn } from '@/lib/utils'

type PaginationProps = {
  page: number
  totalPages: number
  total: number
  baseUrl: string
}

function getPageNumbers(current: number, total: number): (number | 'ellipsis')[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1)
  }

  const pages: (number | 'ellipsis')[] = [1]

  if (current > 3) pages.push('ellipsis')

  const start = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  for (let i = start; i <= end; i++) pages.push(i)

  if (current < total - 2) pages.push('ellipsis')

  pages.push(total)
  return pages
}

export async function Pagination({ page, totalPages, total, baseUrl }: PaginationProps) {
  const t = await getTranslations('Admin.pagination')

  if (totalPages <= 1) {
    return (
      <p className="mt-4 text-xs text-hcc-muted">
        {total} {total === 1 ? t('itemSingular') : t('itemPlural')}
      </p>
    )
  }

  const prevHref = page > 1 ? `${baseUrl}?page=${page - 1}` : null
  const nextHref = page < totalPages ? `${baseUrl}?page=${page + 1}` : null

  const arrowBtn = 'inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-hcc-border text-xs uppercase tracking-wide transition-colors'
  const numBtn = 'inline-flex items-center justify-center min-w-[34px] px-2 py-1.5 rounded text-xs font-mono transition-colors'

  const pageNumbers = getPageNumbers(page, totalPages)

  return (
    <div className="flex items-center justify-between mt-4 gap-4 flex-wrap">
      <p className="text-xs text-hcc-muted">
        {total} {total === 1 ? t('itemSingular') : t('itemPlural')}
      </p>

      <div className="flex items-center gap-1">
        {prevHref ? (
          <Link href={prevHref} className={cn(arrowBtn, 'text-hcc-text hover:bg-hcc-elevated')}>
            <ChevronLeft className="w-3.5 h-3.5" />
            {t('previous')}
          </Link>
        ) : (
          <span className={cn(arrowBtn, 'text-hcc-border opacity-50 cursor-not-allowed')}>
            <ChevronLeft className="w-3.5 h-3.5" />
            {t('previous')}
          </span>
        )}

        <div className="flex items-center gap-1 mx-1">
          {pageNumbers.map((p, i) =>
            p === 'ellipsis' ? (
              <span key={`e-${i}`} className="text-hcc-border px-1 select-none">…</span>
            ) : p === page ? (
              <span key={p} className={cn(numBtn, 'bg-hcc-accent text-hcc-bg font-bold')}>
                {p}
              </span>
            ) : (
              <Link
                key={p}
                href={`${baseUrl}?page=${p}`}
                className={cn(numBtn, 'text-hcc-muted hover:bg-hcc-elevated hover:text-hcc-text')}
              >
                {p}
              </Link>
            )
          )}
        </div>

        {nextHref ? (
          <Link href={nextHref} className={cn(arrowBtn, 'text-hcc-text hover:bg-hcc-elevated')}>
            {t('next')}
            <ChevronRight className="w-3.5 h-3.5" />
          </Link>
        ) : (
          <span className={cn(arrowBtn, 'text-hcc-border opacity-50 cursor-not-allowed')}>
            {t('next')}
            <ChevronRight className="w-3.5 h-3.5" />
          </span>
        )}
      </div>
    </div>
  )
}
