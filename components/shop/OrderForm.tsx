'use client'

import { useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Batch, ProductVariant, Product } from '@/lib/db/schema'
import { formatPrice } from '@/lib/utils'
import { expectedStandardRefund } from '@/lib/pricing'
import { saveCheckoutDetails } from '@/lib/actions/checkout'

type OrderFormProps = {
  batch: Batch & {
    variant: ProductVariant & { product: Product }
  }
  batchId: string
  clientSecret: string
}

export function OrderForm({ batch, batchId, clientSecret }: OrderFormProps) {
  const locale = useLocale()
  const tNotices = useTranslations('Notices')
  const tOrder = useTranslations('OrderNew')
  const stripe = useStripe()
  const elements = useElements()

  const [customerName, setCustomerName] = useState('')
  const [customerEmail, setCustomerEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!stripe || !elements) return

    setError(null)
    setLoading(true)

    // Validate the payment fields first: Stripe requires elements.submit()
    // before any other async work (wallets like Apple Pay depend on it).
    const { error: submitError } = await elements.submit()
    if (submitError) {
      setError(submitError.message ?? tNotices('paymentFailed'))
      setLoading(false)
      return
    }

    // Store name + email on the PaymentIntent before the card is authorized,
    // so the order can be saved even if the customer never returns here.
    const saved = await saveCheckoutDetails({ clientSecret, customerName, customerEmail })
    if (saved !== 'ok') {
      setError(saved === 'batch_closed' ? tNotices('checkoutBatchClosed') : tNotices('checkoutFailed'))
      setLoading(false)
      return
    }

    // No personal data in the URL. batchId only serves the "try again" link;
    // the order itself is built from the PaymentIntent.
    const localePrefix = locale === 'nl' ? '' : `/${locale}`
    const returnUrl = `${window.location.origin}${localePrefix}/order/confirm?batchId=${encodeURIComponent(batchId)}`

    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: returnUrl,
      },
    })

    // If we reach here, Stripe did not redirect — there was an error
    if (stripeError) {
      setError(stripeError.message ?? tNotices('paymentFailed'))
    }

    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Order summary */}
      <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 space-y-1">
        <p className="text-xs uppercase tracking-widest text-[#888888]">{tOrder('preorder')}</p>
        <p className="font-bold uppercase">
          {batch.variant.product.name} — {batch.variant.name}
        </p>
        <p className="text-sm text-[#888888]">
          {tOrder('size')}: {batch.size} &nbsp;·&nbsp; {formatPrice(batch.price)}
        </p>
        {batch.sellingPrice !== null && (
          <p className="text-xs text-[#888888] leading-relaxed pt-1">
            {tOrder('feeNote', { refund: formatPrice(expectedStandardRefund(batch.price, batch.sellingPrice)) })}
          </p>
        )}
      </div>

      {/* Customer fields */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs uppercase tracking-widest text-[#888888]">
            {tOrder('nameLabel')}
          </Label>
          <Input
            id="name"
            type="text"
            required
            value={customerName}
            onChange={e => setCustomerName(e.target.value)}
            placeholder={tOrder('namePlaceholder')}
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5] placeholder:text-[#555]"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs uppercase tracking-widest text-[#888888]">
            {tOrder('emailLabel')}
          </Label>
          <Input
            id="email"
            type="email"
            required
            value={customerEmail}
            onChange={e => setCustomerEmail(e.target.value)}
            placeholder={tOrder('emailPlaceholder')}
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5] placeholder:text-[#555]"
          />
        </div>
      </div>

      {/* Stripe Payment Element */}
      <div>
        <p className="text-xs uppercase tracking-widest text-[#888888] mb-3">
          {tOrder('paymentDetails')}
        </p>
        <PaymentElement />
      </div>

      {/* Error message */}
      {error && (
        <p className="text-sm text-[#f87171]">{error}</p>
      )}

      {/* Submit */}
      <div className="space-y-2">
        <Button
          type="submit"
          disabled={!stripe || loading}
          className="w-full bg-[#e8a0a0] hover:bg-[#d48080] text-[#0a0a0a] font-bold uppercase tracking-wide"
        >
          {loading ? tOrder('submitting') : tOrder('submit')}
        </Button>
        <p className="text-xs text-center text-[#888888]">
          {tOrder('chargeNote')}
        </p>
      </div>
    </form>
  )
}
