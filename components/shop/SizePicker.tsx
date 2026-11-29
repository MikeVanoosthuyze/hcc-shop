import { getTranslations } from 'next-intl/server'
import { isBatchActive, formatPrice, cn } from '@/lib/utils'
import { BatchProgress } from './BatchProgress'
import { Link } from '@/i18n/navigation'
import { compareSizes, type Batch } from '@/lib/db/schema'

type BatchWithCount = Batch & { orderCount: number }

type SizePickerProps = { batches: BatchWithCount[] }

export async function SizePicker({ batches }: SizePickerProps) {
  const t = await getTranslations('SizePicker')
  const bySize = (a: BatchWithCount, b: BatchWithCount) => compareSizes(a.size, b.size)
  const open = batches.filter(isBatchActive).sort(bySize)
  const closed = batches.filter(b => !isBatchActive(b)).sort(bySize)
  const sorted = [...open, ...closed]

  if (sorted.length === 0) {
    return <p className="text-sm text-hcc-muted">{t('noSizes')}</p>
  }

  return (
    <div className="space-y-3">
      {sorted.map(batch => {
        const active = isBatchActive(batch)
        return (
          <div
            key={batch.id}
            className={cn(
              'rounded-xl border p-4 transition-colors',
              active
                ? 'border-hcc-border bg-hcc-surface hover:border-hcc-accent/50'
                : 'border-hcc-border bg-hcc-bg opacity-50'
            )}
          >
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-baseline gap-3">
                <span className="font-bold uppercase text-hcc-text text-lg leading-none">
                  {batch.size}
                </span>
                <span className="font-mono text-sm text-hcc-muted">
                  {formatPrice(batch.price)}
                </span>
              </div>

              {active ? (
                <Link
                  href={`/order/new?batchId=${batch.id}`}
                  className="hcc-btn-primary rounded-lg px-4 py-2 text-xs inline-flex items-center"
                >
                  {t('preorder')}
                </Link>
              ) : (
                <span className={cn(
                  'text-xs uppercase tracking-wide font-bold px-3 py-1 rounded-full',
                  batch.status === 'confirmed'
                    ? 'bg-hcc-confirmed/20 text-hcc-confirmed'
                    : 'bg-hcc-failed/20 text-hcc-failed'
                )}>
                  {batch.status === 'confirmed' ? t('confirmed') : t('closed')}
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
