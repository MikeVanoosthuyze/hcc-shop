import { notFound } from 'next/navigation'
import { getBatchById, getOrdersForBatch, getOrderCountForBatch } from '@/lib/db/queries'
import { BatchProgress } from '@/components/shop/BatchProgress'
import { BatchAdminActions } from '@/components/admin/BatchAdminActions'
import { formatPrice, formatDeadline } from '@/lib/utils'

export const dynamic = 'force-dynamic'

type Props = { params: Promise<{ id: string }> }

export default async function AdminBatchDetailPage({ params }: Props) {
  const { id } = await params
  const batch = await getBatchById(id)
  if (!batch) notFound()

  const batchOrders = await getOrdersForBatch(id)
  const orderCount = await getOrderCountForBatch(id)

  return (
    <div className="p-6">
      <div className="flex items-start justify-between mb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-[#888888] mb-1">Batch detail</p>
          <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5]">
            {batch.variant.product.name} — {batch.variant.name} — {batch.size}
          </h1>
        </div>
        {batch.status === 'open' && <BatchAdminActions batchId={batch.id} />}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Price', value: formatPrice(batch.price) },
          { label: 'Min qty', value: batch.minQuantity },
          { label: 'Deadline', value: formatDeadline(new Date(batch.deadline)) },
          { label: 'Status', value: batch.status },
        ].map(({ label, value }) => (
          <div key={label} className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4">
            <p className="text-xs uppercase tracking-widest text-[#888888] mb-1">{label}</p>
            <p className="font-bold text-[#f5f5f5] capitalize">{value}</p>
          </div>
        ))}
      </div>

      {/* Progress */}
      <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 mb-6">
        <BatchProgress
          orderCount={orderCount}
          minQuantity={batch.minQuantity}
          status={batch.status}
          deadline={new Date(batch.deadline)}
        />
      </div>

      {/* Orders table */}
      <h2 className="text-sm uppercase tracking-widest text-[#888888] mb-3">
        Orders ({batchOrders.length})
      </h2>
      {batchOrders.length === 0 ? (
        <p className="text-sm text-[#888888]">No orders yet.</p>
      ) : (
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                {['Name', 'Email', 'Amount', 'Status', 'Date'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">
                    {h}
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
                  <td className="px-4 py-3">
                    <span className="text-xs uppercase tracking-wide text-[#888888]">
                      {order.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-[#888888] text-xs">
                    {new Date(order.createdAt).toLocaleDateString('en-BE')}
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
