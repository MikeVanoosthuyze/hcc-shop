import { Check } from 'lucide-react'
import { formatDeadline, getBatchProgressLabel, getBatchProgressPercent, cn } from '@/lib/utils'
import type { BatchStatus } from '@/lib/db/schema'

type BatchProgressProps = {
  orderCount: number
  minQuantity: number
  status: BatchStatus
  deadline: Date
  className?: string
}

export function BatchProgress({
  orderCount,
  minQuantity,
  status,
  deadline,
  className,
}: BatchProgressProps) {
  const percent = getBatchProgressPercent(orderCount, minQuantity)
  const label = getBatchProgressLabel(orderCount, minQuantity, status)
  const isNearComplete = percent >= 80 && status === 'open'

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
            <span className="text-hcc-muted font-normal text-xs"> / {minQuantity} minimum</span>
          </span>
        </div>
        {status === 'open' && (
          <span className="text-xs text-hcc-muted">
            {formatDeadline(deadline)}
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
