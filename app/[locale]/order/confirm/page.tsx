import { redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import { confirmOrder } from '@/lib/actions/orders'

type Props = {
  searchParams: Promise<{
    payment_intent?: string
    redirect_status?: string
    customerName?: string
    customerEmail?: string
    batchId?: string
  }>
}

export default async function OrderConfirmPage({ searchParams }: Props) {
  const params = await searchParams
  const locale = await getLocale()
  const pfx = locale === 'nl' ? '' : `/${locale}`

  const {
    payment_intent: paymentIntentId,
    redirect_status: redirectStatus,
    customerName,
    customerEmail,
    batchId,
  } = params

  if (
    redirectStatus !== 'succeeded' ||
    !paymentIntentId ||
    !customerName ||
    !customerEmail ||
    !batchId
  ) {
    redirect(batchId ? `${pfx}/order/new?batchId=${batchId}&error=payment_failed` : `${pfx}/shop`)
  }

  try {
    const { orderId } = await confirmOrder({
      paymentIntentId,
      customerName,
      customerEmail,
      batchId,
    })

    redirect(`${pfx}/order/${orderId}`)
  } catch (error) {
    console.error('Failed to confirm order:', error)
    redirect(`${pfx}/shop?error=confirm_failed`)
  }
}
