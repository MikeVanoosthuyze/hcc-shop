import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { CheckCircle, Clock, XCircle, AlertCircle } from 'lucide-react'
import { getOrderWithDetails } from '@/lib/domain/orders'
import { BatchProgress } from '@/components/shop/BatchProgress'
import { formatPrice } from '@/lib/utils'
import type { OrderStatus } from '@/lib/db/schema'
import { getOrderCountForBatch } from '@/lib/db/queries'
import { Link } from '@/i18n/navigation'

type Props = {
  params: Promise<{ locale: string; id: string }>
}

function StatusIcon({ status }: { status: OrderStatus }) {
  const classes = 'w-14 h-14 mx-auto mb-4'
  switch (status) {
    case 'captured':
      return <CheckCircle className={`${classes} text-hcc-confirmed`} />
    case 'authorized':
      return <Clock className={`${classes} text-hcc-accent`} />
    case 'cancelled':
    case 'failed':
      return <XCircle className={`${classes} text-hcc-failed`} />
    default:
      return <AlertCircle className={`${classes} text-hcc-muted`} />
  }
}

export default async function OrderStatusPage({ params }: Props) {
  const { id } = await params
  const t = await getTranslations('OrderStatus')
  const order = await getOrderWithDetails(id)

  if (!order) notFound()

  const { batch } = order
  const { variant } = batch
  const { product } = variant

  const orderCount = await getOrderCountForBatch(batch.id)
  const statusT = t.raw(`status.${order.status}`) as { label: string; message: string }

  return (
    <main className="min-h-screen bg-hcc-bg py-12 px-4">
      <div className="max-w-lg mx-auto">

        <div className="text-center mb-10 animate-in fade-in duration-500">
          <StatusIcon status={order.status} />
          <h1 className="text-2xl font-bold uppercase tracking-widest text-hcc-text mb-2">
            {statusT.label}
          </h1>
          <p className="text-sm text-hcc-muted max-w-sm mx-auto leading-relaxed">
            {statusT.message}
          </p>
        </div>

        <div className="rounded-xl border border-hcc-border bg-hcc-surface p-5 space-y-4 mb-6">
          <div>
            <p className="hcc-label mb-0.5">{t('reference')}</p>
            <p className="font-mono text-sm text-hcc-text">{order.id}</p>
          </div>

          <div className="border-t border-hcc-border pt-4">
            <p className="hcc-label mb-0.5">{t('product')}</p>
            <p className="font-bold uppercase text-hcc-text">{product.name}</p>
            <p className="text-sm text-hcc-muted">
              {variant.name} · {t('size')} {batch.size}
            </p>
          </div>

          <div className="border-t border-hcc-border pt-4 flex justify-between items-baseline">
            <div>
              <p className="hcc-label mb-0.5">{t('amount')}</p>
              <p className="text-hcc-text">{formatPrice(order.amount - (order.feeRefund ?? 0))}</p>
              {!!order.feeRefund && (
                <p className="text-xs text-hcc-muted">
                  {t('feeRefunded', { charged: formatPrice(order.amount), refund: formatPrice(order.feeRefund) })}
                </p>
              )}
            </div>
            <div className="text-right">
              <p className="hcc-label mb-0.5">{t('name')}</p>
              <p className="text-sm text-hcc-text">{order.customerName}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-hcc-border bg-hcc-surface p-5 mb-8">
          <p className="hcc-label mb-3">{t('batchProgress')}</p>
          <BatchProgress
            orderCount={orderCount}
            minQuantity={batch.minQuantity}
            status={batch.status}
            deadline={new Date(batch.deadline)}
          />
        </div>

        <div className="text-center space-y-3">
          <Link
            href={`/products/${product.slug}`}
            className="block text-xs uppercase tracking-widest text-hcc-muted hover:text-hcc-text transition-colors"
          >
            {t('viewProduct')}
          </Link>
          <Link
            href="/shop"
            className="block text-xs uppercase tracking-widest text-hcc-muted hover:text-hcc-text transition-colors"
          >
            {t('backToShop')}
          </Link>
        </div>
      </div>
    </main>
  )
}
