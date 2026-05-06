import Link from 'next/link'
import { getAllOrdersWithDetails } from '@/lib/db/queries'
import { formatPrice } from '@/lib/utils'
import type { OrderStatus } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const styles: Record<OrderStatus, string> = {
    authorized: 'bg-[#e8a0a0]/20 text-[#e8a0a0]',
    captured:   'bg-[#4ade80]/20 text-[#4ade80]',
    cancelled:  'bg-[#f87171]/20 text-[#f87171]',
    failed:     'bg-[#f87171]/20 text-[#f87171]',
  }
  return (
    <span className={`text-xs uppercase tracking-wide font-bold px-2 py-0.5 rounded-full ${styles[status]}`}>
      {status}
    </span>
  )
}

export default async function AdminOrdersPage() {
  const orders = await getAllOrdersWithDetails()

  return (
    <div className="p-6">
      <h1 className="text-xl font-bold uppercase tracking-wide text-[#f5f5f5] mb-6">
        Orders ({orders.length})
      </h1>

      {orders.length === 0 ? (
        <p className="text-sm text-[#888888]">No orders yet.</p>
      ) : (
        <div className="rounded-xl border border-[#2a2a2a] overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#2a2a2a] bg-[#141414]">
                {['Customer', 'Email', 'Product', 'Size', 'Amount', 'Status', 'Date'].map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-[#888888] font-medium">
                    {h}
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
                    <Link
                      href={`/admin/batches/${order.batchId}`}
                      className="text-[#888888] hover:text-[#e8a0a0] transition-colors"
                    >
                      {order.batch.variant.product.name}
                      <span className="block text-xs text-[#555]">
                        {order.batch.variant.name} · {order.batch.size}
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-[#f5f5f5] font-mono">{order.batch.size}</td>
                  <td className="px-4 py-3 text-[#f5f5f5]">{formatPrice(order.amount)}</td>
                  <td className="px-4 py-3">
                    <OrderStatusBadge status={order.status} />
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
