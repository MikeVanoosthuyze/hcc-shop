import Link from 'next/link'
import { Plus } from 'lucide-react'
import { getAllBatchesWithCounts } from '@/lib/db/queries'
import { formatPrice } from '@/lib/utils'
import { getTranslations } from 'next-intl/server'
import { Button } from '@/components/ui/button'
import { BatchAdminActions } from '@/components/admin/BatchAdminActions'
import { Pagination } from '@/components/admin/Pagination'
import type { BatchStatus } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ page?: string }> }

const statusStyles: Record<BatchStatus, string> = {
  open: 'bg-[#e8a0a0]/20 text-[#e8a0a0]',
  confirmed: 'bg-[#4ade80]/20 text-[#4ade80]',
  failed: 'bg-[#f87171]/20 text-[#f87171]',
}

export default async function AdminBatchesPage({ searchParams }: Props) {
  const { page: pageParam } = await searchParams
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1)

  const [pagedBatches, t] = await Promise.all([
    getAllBatchesWithCounts({ page }),
    getTranslations('Admin.batches'),
  ])
  const { items: batches, total, totalPages } = pagedBatches

  const statusLabels: Record<BatchStatus, string> = {
    open: t('statusOpen'),
    confirmed: t('statusConfirmed'),
    failed: t('statusFailed'),
  }

  function formatDeadline(deadline: Date): string {
    const now = new Date()
    const diffMs = deadline.getTime() - now.getTime()
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24))
    if (diffMs <= 0) return t('deadlinePassed')
    if (diffDays === 1) return t('deadlineTomorrow')
    if (diffDays <= 6) return t('deadlineInDays', { days: diffDays })
    return deadline.toLocaleDateString('nl-BE', { day: 'numeric', month: 'short' })
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5]">
          {t('title')}
        </h1>
        <Link href="/admin/batches/new">
          <Button size="sm" className="bg-[#e8a0a0] hover:bg-[#d48080] text-[#0a0a0a] font-bold uppercase tracking-wide">
            <Plus className="w-4 h-4 mr-1" />
            {t('newBatch')}
          </Button>
        </Link>
      </div>

      {batches.length === 0 ? (
        <p className="text-[#888888] text-sm">{t('empty')}</p>
      ) : (
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                {(['colProduct', 'colVariant', 'colSize', 'colPrice', 'colOrders', 'colDeadline', 'colStatus', 'colActions'] as const).map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batches.map(batch => (
                <tr key={batch.id} className="border-b border-[#2a2a2a] last:border-0 hover:bg-[#1a1a1a] transition-colors">
                  <td className="px-4 py-3 text-[#f5f5f5] font-medium">
                    <Link href={`/admin/batches/${batch.id}`} className="hover:text-[#e8a0a0]">
                      {batch.variant.product.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[#888888]">{batch.variant.name}</td>
                  <td className="px-4 py-3 text-[#f5f5f5] font-mono">{batch.size}</td>
                  <td className="px-4 py-3 text-[#f5f5f5]">{formatPrice(batch.price)}</td>
                  <td className="px-4 py-3">
                    <span className={batch.orderCount >= batch.minQuantity ? 'text-[#4ade80]' : 'text-[#f5f5f5]'}>
                      {batch.orderCount}
                    </span>
                    <span className="text-[#888888]"> / {batch.minQuantity}</span>
                  </td>
                  <td className="px-4 py-3 text-[#888888] text-xs">{formatDeadline(new Date(batch.deadline))}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs uppercase tracking-wide font-bold px-2 py-0.5 rounded-full ${statusStyles[batch.status]}`}>
                      {statusLabels[batch.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {batch.status === 'open' && <BatchAdminActions batchId={batch.id} />}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} total={total} baseUrl="/admin/batches" />
    </div>
  )
}
