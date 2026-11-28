import { Check } from 'lucide-react'
import { getTranslations, getLocale } from 'next-intl/server'
import { getBatchProgressPercent, cn } from '@/lib/utils'
import type { BatchStatus } from '@/lib/db/schema'

type BatchProgressProps = {
  orderCount: number
  minQuantity: number
  status: BatchStatus
  deadline: Date
  className?: string
}

export async function BatchProgress({
  orderCount,
  minQuantity,
  status,
  deadline,
  className,
}: BatchProgressProps) {
  const t = await getTranslations('BatchProgress')
  const locale = await getLocale()

  const percent = getBatchProgressPercent(orderCount, minQuantity)
  const isNearComplete = percent >= 80 && status === 'open'

  const label = (() => {
    if (status === 'confirmed') return t('confirmed')
    if (status === 'failed') return t('failed')
    const remaining = minQuantity - orderCount
    if (remaining <= 0) return t('minimumReached')
    if (remaining === 1) return t('oneMore')
    return t('moreNeeded', { count: remaining })
  })()

  const deadlineLabel = (() => {
    const now = new Date()
    const diffMs = deadline.getTime() - now.getTime()
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
    if (diffMs <= 0) return t('deadlinePassed')
    if (diffDays === 1) return t('closesTomorrow')
    if (diffDays <= 6) return t('closesInDays', { days: diffDays })
    return t('closesOn', {
      date: deadline.toLocaleDateString(locale === 'nl' ? 'nl-BE' : 'en-BE', {
        day: 'numeric',
        month: 'long',
      }),
    })
  })()

  const barColor = cn(
    'h-full rounded-full transition-all duration-500',
    status === 'confirmed' ? 'bg-hcc-confirmed' :
    status === 'failed'    ? 'bg-hcc-failed' :
                             'bg-hcc-accent'
  )

  const labelColor =
    status === 'confirmed' ? 'text-hcc-confirmed' :
    status === 'failed'    ? 'text-hcc-failed' :
                             'text-hcc-muted'

  return (
    <div className={className}>
      <div className="flex justify-between items-baseline mb-2">
        <div className="flex items-center gap-1.5">
          {status === 'confirmed' && (
            <Check className="w-3.5 h-3.5 text-hcc-confirmed" />
          )}
          <span className="text-sm font-bold text-hcc-text tabular-nums">
            {orderCount}
            <span className="text-hcc-muted font-normal text-xs"> / {minQuantity} min</span>
          </span>
        </div>
        {status === 'open' && (
          <span className="text-xs text-hcc-muted">
            {deadlineLabel}
          </span>
        )}
      </div>

      <div
        className={cn(
          'h-2 w-full rounded-full bg-hcc-border overflow-hidden',
          isNearComplete && 'ring-1 ring-hcc-accent/30'
        )}
      >
        <div
          className={cn(barColor, isNearComplete && 'animate-pulse')}
          style={{ width: `${percent}%` }}
        />
      </div>

      <p className={cn('mt-1.5 text-xs', labelColor)}>{label}</p>
    </div>
  )
}
