import { redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import { confirmOrder } from '@/lib/domain/orders'

type Props = {
  searchParams: Promise<{
    payment_intent?: string
    batchId?: string
  }>
}

// Stripe redirects here after the card was authorized (or not). The Stripe
// webhook saves the order too, so this page mostly finds it already there.
export default async function OrderConfirmPage({ searchParams }: Props) {
  const { payment_intent: paymentIntentId, batchId } = await searchParams
  const locale = await getLocale()
  const pfx = locale === 'nl' ? '' : `/${locale}`

  // Only used to send the customer back to the right order form. Everything
  // about the order itself comes from the PaymentIntent (see confirmOrder).
  const retryUrl = batchId
    ? `${pfx}/order/new?batchId=${encodeURIComponent(batchId)}&error=payment_failed`
    : `${pfx}/shop?error=payment_failed`

  if (!paymentIntentId) {
    redirect(retryUrl)
  }

  // redirect() works by throwing, so it must stay outside the try/catch —
  // otherwise the catch swallows the success redirect.
  let destination: string
  try {
    const result = await confirmOrder(paymentIntentId)

    switch (result.status) {
      case 'ok':
        destination = `${pfx}/order/${result.orderId}`
        break
      case 'not_authorized':
        destination = retryUrl
        break
      case 'batch_closed':
        destination = `${pfx}/shop?error=batch_closed`
        break
    }
  } catch (error) {
    console.error('Failed to confirm order:', error)
    destination = `${pfx}/shop?error=confirm_failed`
  }

  redirect(destination)
}
