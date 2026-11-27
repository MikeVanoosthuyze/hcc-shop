import Link from 'next/link'
import { getAllOrdersWithDetails } from '@/lib/db/queries'
import { formatPrice } from '@/lib/utils'
import { getTranslations } from 'next-intl/server'
import { Pagination } from '@/components/admin/Pagination'
import type { OrderStatus } from '@/lib/db/schema'

type Props = { searchParams: Promise<{ page?: string }> }

export const dynamic = 'force-dynamic'

const statusStyles: Record<OrderStatus, string> = {
  authorized: 'bg-[#e8a0a0]/20 text-[#e8a0a0]',
  captured:   'bg-[#4ade80]/20 text-[#4ade80]',
  cancelled:  'bg-[#f87171]/20 text-[#f87171]',
  failed:     'bg-[#f87171]/20 text-[#f87171]',
}

export default async function AdminOrdersPage({ searchParams }: Props) {
  const { page: pageParam } = await searchParams
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1)

  const [pagedOrders, t] = await Promise.all([
    getAllOrdersWithDetails({ page }),
    getTranslations('Admin.orders'),
  ])
  const { items: orders, total, totalPages } = pagedOrders

  const statusLabels: Record<OrderStatus, string> = {
    authorized: t('statusAuthorized'),
    captured: t('statusCaptured'),
    cancelled: t('statusCancelled'),
    failed: t('statusFailed'),
  }

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-6">
        {t('title', { count: total })}
      </h1>

      {orders.length === 0 ? (
        <p className="text-sm text-[#888888]">{t('empty')}</p>
      ) : (
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                {(['colCustomer', 'colEmail', 'colProduct', 'colSize', 'colAmount', 'colStatus', 'colDate'] as const).map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {orders.map(order => (
                <tr key={order.id} className="border-b border-[#2a2a2a] last:border-0 hover:bg-[#1a1a1a] transition-colors">
                  <td className="px-4 py-3 text-[#f5f5f5]">{order.customerName}</td>
                  <td className="px-4 py-3 text-[#888888] text-xs">{order.customerEmail}</td>
                  <td className="px-4 py-3">
                    <Link href={`/admin/batches/${order.batchId}`} className="text-[#888888] hover:text-[#e8a0a0] transition-colors">
                      {order.batch.variant.product.name}
                      <span className="block text-xs text-[#555]">
                        {order.batch.variant.name} · {order.batch.size}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[#f5f5f5] font-mono">{order.batch.size}</td>
                  <td className="px-4 py-3 text-[#f5f5f5]">{formatPrice(order.amount)}</td>
                  <td className="px-4 py-3">
                    <span className={`text-xs uppercase tracking-wide font-bold px-2 py-0.5 rounded-full ${statusStyles[order.status]}`}>
                      {statusLabels[order.status]}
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

      <Pagination page={page} totalPages={totalPages} total={total} baseUrl="/admin/orders" />
    </div>
  )
}
