import Stripe from 'stripe'
import { isBuildPhase } from '@/lib/build-phase'

const secretKey = process.env.STRIPE_SECRET_KEY

if (!secretKey && !isBuildPhase) {
  throw new Error('STRIPE_SECRET_KEY environment variable is not set')
}

// `next build` runs without secrets. The SDK refuses to construct without a
// key, but nothing calls Stripe during the build, so a placeholder is safe.
export const stripe = new Stripe(secretKey ?? 'sk_build_phase_placeholder', {
  apiVersion: '2026-04-22.dahlia',
  typescript: true,
})

export const STRIPE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''
