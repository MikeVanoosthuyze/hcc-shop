import { redirect } from 'next/navigation'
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
    const returnUrl = batchId
      ? `/order/new?batchId=${batchId}&error=payment_failed`
      : '/'
    redirect(returnUrl)
  }

  try {
    const { orderId } = await confirmOrder({
      paymentIntentId,
      customerName,
      customerEmail,
      batchId,
    })

    redirect(`/order/${orderId}`)
  } catch (error) {
    console.error('Failed to confirm order:', error)
    redirect('/?error=confirm_failed')
  }
}
