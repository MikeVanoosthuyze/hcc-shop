import Link from 'next/link'
import { isBatchActive, formatPrice, cn } from '@/lib/utils'
import type { Batch } from '@/lib/db/schema'
import { BatchProgress } from './BatchProgress'

type BatchWithCount = Batch & { orderCount: number }

type SizePickerProps = {
  batches: BatchWithCount[]
}

export function SizePicker({ batches }: SizePickerProps) {
  if (batches.length === 0) {
    return (
      <p className="text-sm text-[#888888]">No sizes currently available.</p>
    )
  }

  return (
    <div className="space-y-4">
      {batches.map((batch) => {
        const active = isBatchActive(batch)

        return (
          <div
            key={batch.id}
            className={cn(
              'rounded-xl border p-4 transition-colors',
              active
                ? 'border-[#2a2a2a] bg-[#141414] hover:border-[#e8a0a0]'
                : 'border-[#2a2a2a] bg-[#0f0f0f] opacity-60'
            )}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <span className="font-bold uppercase text-[#f5f5f5]">
                  {batch.size}
                </span>
                <span className="ml-3 text-sm text-[#888888]">
                  {formatPrice(batch.price)}
                </span>
              </div>

              {active ? (
                <Link
                  href={`/order/new?batchId=${batch.id}`}
                  className="rounded-lg bg-[#e8a0a0] hover:bg-[#d48080] text-[#0a0a0a] text-xs font-bold uppercase tracking-wide px-4 py-2 transition-colors"
                >
                  Pre-order
                </Link>
              ) : (
                <span
                  className={cn(
                    'text-xs uppercase tracking-wide font-bold px-3 py-1 rounded-full',
                    batch.status === 'confirmed'
                      ? 'bg-[#4ade80]/20 text-[#4ade80]'
                      : 'bg-[#f87171]/20 text-[#f87171]'
                  )}
                >
                  {batch.status === 'confirmed' ? 'Confirmed' : 'Closed'}
                </span>
              )}
            </div>

            <BatchProgress
              orderCount={batch.orderCount}
              minQuantity={batch.minQuantity}
              status={batch.status}
              deadline={new Date(batch.deadline)}
            />
          </div>
        )
      })}
    </div>
  )
}
