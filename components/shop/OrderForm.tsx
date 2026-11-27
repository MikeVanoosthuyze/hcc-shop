'use client'

import { useState } from 'react'
import { useLocale } from 'next-intl'
import { useStripe, useElements, PaymentElement } from '@stripe/react-stripe-js'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { Batch, ProductVariant, Product } from '@/lib/db/schema'
import { formatPrice } from '@/lib/utils'

type OrderFormProps = {
  batch: Batch & {
    variant: ProductVariant & { product: Product }
  }
  batchId: string
}

export function OrderForm({ batch, batchId }: OrderFormProps) {
  const locale = useLocale()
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

    const params = new URLSearchParams({
      customerName,
      customerEmail,
      batchId,
    })

    const localePrefix = locale === 'nl' ? '' : `/${locale}`
    const returnUrl = `${window.location.origin}${localePrefix}/order/confirm?${params.toString()}`

    const { error: stripeError } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: returnUrl,
      },
    })

    // If we reach here, Stripe did not redirect — there was an error
    if (stripeError) {
      setError(stripeError.message ?? 'Payment failed. Please try again.')
    }

    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Order summary */}
      <div className="rounded-xl border border-[#2a2a2a] bg-[#141414] p-4 space-y-1">
        <p className="text-xs uppercase tracking-widest text-[#888888]">Pre-ordering</p>
        <p className="font-bold uppercase">
          {batch.variant.product.name} — {batch.variant.name}
        </p>
        <p className="text-sm text-[#888888]">
          Size: {batch.size} &nbsp;·&nbsp; {formatPrice(batch.price)}
        </p>
      </div>

      {/* Customer fields */}
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-xs uppercase tracking-widest text-[#888888]">
            Full name
          </Label>
          <Input
            id="name"
            type="text"
            required
            value={customerName}
            onChange={e => setCustomerName(e.target.value)}
            placeholder="Your name"
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5] placeholder:text-[#555]"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email" className="text-xs uppercase tracking-widest text-[#888888]">
            Email address
          </Label>
          <Input
            id="email"
            type="email"
            required
            value={customerEmail}
            onChange={e => setCustomerEmail(e.target.value)}
            placeholder="your@email.com"
            className="bg-[#141414] border-[#2a2a2a] text-[#f5f5f5] placeholder:text-[#555]"
          />
        </div>
      </div>

      {/* Stripe Payment Element */}
      <div>
        <p className="text-xs uppercase tracking-widest text-[#888888] mb-3">
          Payment details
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
          {loading ? 'Processing…' : 'Authorize pre-order'}
        </Button>
        <p className="text-xs text-center text-[#888888]">
          Your card will not be charged until this batch reaches its minimum.
        </p>
      </div>
    </form>
  )
}
