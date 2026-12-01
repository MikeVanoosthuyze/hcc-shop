'use client'

import { Elements } from '@stripe/react-stripe-js'
import { loadStripe } from '@stripe/stripe-js'
import { useLocale } from 'next-intl'

// Load Stripe outside of component render to avoid recreating on every render
const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''
)

type StripeProviderProps = {
  clientSecret: string
  children: React.ReactNode
}

export function StripeProvider({ clientSecret, children }: StripeProviderProps) {
  // The payment form in the site's language instead of the browser's
  const locale = useLocale() === 'nl' ? 'nl' : 'en'

  return (
    <Elements
      stripe={stripePromise}
      options={{
        clientSecret,
        locale,
        appearance: {
          theme: 'night',
          variables: {
            colorPrimary: '#e8a0a0',
            colorBackground: '#141414',
            colorText: '#f5f5f5',
            colorDanger: '#f87171',
            fontFamily: 'inherit',
            borderRadius: '8px',
          },
        },
      }}
    >
      {children}
    </Elements>
  )
}
