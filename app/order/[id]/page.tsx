import { notFound } from 'next/navigation'
import Link from 'next/link'
import { CheckCircle, Clock, XCircle, AlertCircle } from 'lucide-react'
import { getOrderWithDetails } from '@/lib/actions/orders'
import { BatchProgress } from '@/components/shop/BatchProgress'
import { formatPrice, getOrderStatusLabel, getOrderStatusMessage } from '@/lib/utils'
import type { OrderStatus } from '@/lib/db/schema'
import { getOrderCountForBatch } from '@/lib/db/queries'

type Props = {
  params: Promise<{ id: string }>
}

function StatusIcon({ status }: { status: OrderStatus }) {
  const classes = 'w-14 h-14 mx-auto mb-4'
  switch (status) {
    case 'captured':
      return <CheckCircle className={`${classes} text-[#4ade80]`} />
    case 'authorized':
      return <Clock className={`${classes} text-[#e8a0a0]`} />
    case 'cancelled':
    case 'failed':
      return <XCircle className={`${classes} text-[#f87171]`} />
    default:
      return <AlertCircle className={`${classes} text-[#888888]`} />
  }
}

export default async function OrderStatusPage({ params }: Props) {
  const { id } = await params
  const order = await getOrderWithDetails(id)

  if (!order) notFound()

  const { batch } = order
  const { variant } = batch
  const { product } = variant

  const orderCount = await getOrderCountForBatch(batch.id)

  return (
    <main className="min-h-screen bg-[#0a0a0a] py-12 px-4">
      <div className="max-w-lg mx-auto">

        {/* Status header */}
        <div className="text-center mb-10 animate-in fade-in duration-500">
          <StatusIcon status={order.status} />
          <h1 className="text-2xl font-bold uppercase tracking-widest text-hcc-text mb-2">
            {getOrderStatusLabel(order.status)}
          </h1>
          <p className="text-sm text-hcc-muted max-w-sm mx-auto leading-relaxed">
            {getOrderStatusMessage(order.status)}
          </p>
        </div>

        {/* Order details card */}
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-5 space-y-4 mb-6">
          <div>
            <p className="text-xs uppercase tracking-widest text-[#888888] mb-0.5">
              Order reference
            </p>
            <p className="font-mono text-sm text-[#f5f5f5]">
              {order.id}
            </p>
          </div>

          <div className="border-t border-[#2a2a2a] pt-4">
            <p className="text-xs uppercase tracking-widest text-[#888888] mb-0.5">
              Product
            </p>
            <p className="font-bold uppercase text-[#f5f5f5]">
              {product.name}
            </p>
            <p className="text-sm text-[#888888]">
              {variant.name} · Size {batch.size}
            </p>
          </div>

          <div className="border-t border-[#2a2a2a] pt-4 flex justify-between items-baseline">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#888888] mb-0.5">
                Amount
              </p>
              <p className="text-[#f5f5f5]">{formatPrice(order.amount)}</p>
            </div>
            <div className="text-right">
              <p className="text-xs uppercase tracking-widest text-[#888888] mb-0.5">
                Name
              </p>
              <p className="text-sm text-[#f5f5f5]">{order.customerName}</p>
            </div>
          </div>
        </div>

        {/* Batch progress */}
        <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-5 mb-8">
          <p className="text-xs uppercase tracking-widest text-[#888888] mb-3">
            Batch progress
          </p>
          <BatchProgress
            orderCount={orderCount}
            minQuantity={batch.minQuantity}
            status={batch.status}
            deadline={new Date(batch.deadline)}
          />
        </div>

        {/* Navigation */}
        <div className="text-center space-y-3">
          <Link
            href={`/products/${product.slug}`}
            className="block text-xs uppercase tracking-widest text-[#888888] hover:text-[#f5f5f5] transition-colors"
          >
            View product page
          </Link>
          <Link
            href="/"
            className="block text-xs uppercase tracking-widest text-[#888888] hover:text-[#f5f5f5] transition-colors"
          >
            Back to shop
          </Link>
        </div>
      </div>
    </main>
  )
}
