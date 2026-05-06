import { notFound } from 'next/navigation'
import { getBatchById } from '@/lib/db/queries'
import { initializeOrder } from '@/lib/actions/orders'
import { isBatchActive } from '@/lib/utils'
import { StripeProvider } from '@/components/shop/StripeProvider'
import { OrderForm } from '@/components/shop/OrderForm'

type Props = {
  searchParams: Promise<{ batchId?: string }>
}

export default async function OrderNewPage({ searchParams }: Props) {
  const { batchId } = await searchParams

  if (!batchId) notFound()

  const batch = await getBatchById(batchId)

  if (!batch || !isBatchActive(batch)) notFound()

  const { clientSecret } = await initializeOrder(batchId)

  return (
    <main className="min-h-screen bg-[#0a0a0a] py-12 px-4">
      <div className="max-w-lg mx-auto">
        <h1 className="text-2xl font-bold uppercase tracking-widest text-[#f5f5f5] mb-8">
          Pre-order
        </h1>
        <StripeProvider clientSecret={clientSecret}>
          <OrderForm batch={batch} batchId={batchId} />
        </StripeProvider>
      </div>
    </main>
  )
}
