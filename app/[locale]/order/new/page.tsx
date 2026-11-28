import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'
import { getBatchById } from '@/lib/db/queries'
import { Suspense } from 'react'
import { initializeOrder } from '@/lib/domain/orders'
import { isBatchActive, formatPrice } from '@/lib/utils'
import { StripeProvider } from '@/components/shop/StripeProvider'
import { OrderForm } from '@/components/shop/OrderForm'
import { ErrorNotice } from '@/components/shop/ErrorNotice'

type Props = {
  searchParams: Promise<{ batchId?: string }>
}

export default async function OrderNewPage({ searchParams }: Props) {
  const { batchId } = await searchParams

  if (!batchId) notFound()

  const batch = await getBatchById(batchId)

  if (!batch || !isBatchActive(batch)) notFound()

  const { clientSecret } = await initializeOrder(batchId)
  const t = await getTranslations('OrderNew')

  return (
    <main className="min-h-screen bg-hcc-bg py-12 px-4">
      <div className="max-w-5xl mx-auto">

        <Suspense fallback={null}>
          <ErrorNotice />
        </Suspense>

        <div className="mb-8">
          <p className="hcc-label mb-1">{t('preorder')}</p>
          <h1 className="text-2xl font-bold uppercase tracking-widest text-hcc-text">
            {t('title')}
          </h1>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr_420px] gap-8">

          <div className="hidden md:block">
            <div className="hcc-card p-6 space-y-4">
              <div>
                <p className="hcc-label mb-1">{batch.variant.product.name}</p>
                <p className="text-xl font-bold uppercase tracking-wide text-hcc-text">
                  {batch.variant.name}
                </p>
              </div>
              <div className="border-t border-hcc-border pt-4 flex gap-6">
                <div>
                  <p className="hcc-label mb-0.5">{t('size')}</p>
                  <p className="font-mono font-bold text-hcc-text">{batch.size}</p>
                </div>
                <div>
                  <p className="hcc-label mb-0.5">{t('price')}</p>
                  <p className="font-mono font-bold text-hcc-text">{formatPrice(batch.price)}</p>
                </div>
              </div>
              <div className="border-t border-hcc-border pt-4">
                <p className="text-xs text-hcc-muted leading-relaxed">
                  {t('disclaimer')}
                </p>
              </div>
            </div>
          </div>

          <div>
            <StripeProvider clientSecret={clientSecret}>
              <OrderForm batch={batch} batchId={batchId} clientSecret={clientSecret} />
            </StripeProvider>
          </div>

        </div>
      </div>
    </main>
  )
}
