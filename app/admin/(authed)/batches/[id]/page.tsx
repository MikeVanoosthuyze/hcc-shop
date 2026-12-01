import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getBatchById, getOrdersForBatch, getOrderCountForBatch } from '@/lib/db/queries'
import { BatchProgress } from '@/components/shop/BatchProgress'
import { BatchAdminActions } from '@/components/admin/BatchAdminActions'
import { formatPrice } from '@/lib/utils'
import type { OrderStatus } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export default async function AdminBatchDetailPage({ params }: Props) {
  const { id } = await params
  const [batch, batchOrders, orderCount, t] = await Promise.all([
    getBatchById(id),
    getOrdersForBatch(id),
    getOrderCountForBatch(id),
    getTranslations('Admin.batchDetail'),
  ])

  if (!batch) notFound()

  const deadlineFormatted = new Date(batch.deadline).toLocaleDateString('nl-BE', {
    day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit',
  })

  const batchStatusLabels = {
    open: t('statusOpen'),
    confirmed: t('statusConfirmed'),
    failed: t('statusFailed'),
  }

  const orderStatusLabels: Record<OrderStatus, string> = {
    authorized: t('statusAuthorized'),
    captured: t('statusCaptured'),
    cancelled: t('statusCancelled'),
    failed: t('statusFailed'),
  }

  return (
    <div className="p-6">
      <div className="flex items-start justify-between mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#888888] mb-1">{t('subtitle')}</p>
          <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5]">
            {batch.variant.product.name} — {batch.variant.name} — {batch.size}
          </h1>
        </div>
        {batch.status === 'open' && <BatchAdminActions batchId={batch.id} />}
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {[
          { label: t('colPrice'), value: formatPrice(batch.price) },
          // Batches from before fee refunds have no selling price
          { label: t('colSellingPrice'), value: batch.sellingPrice === null ? '—' : formatPrice(batch.sellingPrice) },
          { label: t('colMinQty'), value: batch.minQuantity },
          { label: t('colDeadline'), value: deadlineFormatted },
          { label: t('colStatus'), value: batchStatusLabels[batch.status] },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
            <p className="text-xs uppercase tracking-widest text-[#888888] mb-1">{label}</p>
            <p className="font-bold text-[#f5f5f5]">{value}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 mb-6">
        <BatchProgress
          orderCount={orderCount}
          minQuantity={batch.minQuantity}
          status={batch.status}
          deadline={new Date(batch.deadline)}
        />
      </div>

      <h2 className="text-sm uppercase tracking-widest text-[#888888] mb-3">
        {t('orders', { count: batchOrders.length })}
      </h2>
      {batchOrders.length === 0 ? (
        <p className="text-sm text-[#888888]">{t('noOrders')}</p>
      ) : (
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                {(['colName', 'colEmail', 'colAmount', 'colFee', 'colRefund', 'colStatus', 'colDate'] as const).map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {batchOrders.map(order => (
                <tr key={order.id} className="border-b border-[#2a2a2a] last:border-0 hover:bg-[#1a1a1a]">
                  <td className="px-4 py-3 text-[#f5f5f5]">{order.customerName}</td>
                  <td className="px-4 py-3 text-[#888888]">{order.customerEmail}</td>
                  <td className="px-4 py-3 text-[#f5f5f5]">{formatPrice(order.amount)}</td>
                  <td className="px-4 py-3 text-[#888888]">{order.stripeFee === null ? '—' : formatPrice(order.stripeFee)}</td>
                  <td className="px-4 py-3 text-[#888888]">{order.feeRefund === null ? '—' : formatPrice(order.feeRefund)}</td>
                  <td className="px-4 py-3">
                    <span className="text-xs uppercase tracking-wide text-[#888888]">
                      {orderStatusLabels[order.status]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#888888] text-xs">
                    {new Date(order.createdAt).toLocaleDateString('nl-BE')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
