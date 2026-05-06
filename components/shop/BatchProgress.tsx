import { formatDeadline, getBatchProgressLabel, getBatchProgressPercent } from '@/lib/utils'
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

  const fillColor =
    status === 'confirmed'
      ? 'bg-[#4ade80]'
      : status === 'failed'
      ? 'bg-[#f87171]'
      : 'bg-[#e8a0a0]'

  return (
    <div className={className}>
      <div className="flex justify-between items-baseline mb-1.5">
        <span className="text-xs uppercase tracking-widest text-[#888888]">
          {orderCount} of {minQuantity} minimum
        </span>
        {status === 'open' && (
          <span className="text-xs text-[#888888]">
            {formatDeadline(deadline)}
          </span>
        )}
      </div>

      <div className="h-1.5 w-full rounded-full bg-[#2a2a2a] overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${fillColor}`}
          style={{ width: `${percent}%` }}
        />
      </div>

      <p
        className={`mt-1.5 text-xs ${
          status === 'confirmed'
            ? 'text-[#4ade80]'
            : status === 'failed'
            ? 'text-[#f87171]'
            : 'text-[#888888]'
        }`}
      >
        {label}
      </p>
    </div>
  )
}
