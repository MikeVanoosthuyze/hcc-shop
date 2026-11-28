import { NextRequest, NextResponse } from 'next/server'
import { stripe } from '@/lib/stripe'
import { db } from '@/lib/db'
import { orders } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import type Stripe from 'stripe'
import { confirmOrder } from '@/lib/domain/orders'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const body = await request.text()
  const signature = request.headers.get('stripe-signature')

  if (!signature) {
    return NextResponse.json({ error: 'Missing stripe-signature header' }, { status: 400 })
  }

  let event: Stripe.Event

  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    )
  } catch (err) {
    console.error('Webhook signature verification failed:', err)
    return NextResponse.json({ error: 'Invalid signature' }, { status: 400 })
  }

  try {
    await handleStripeEvent(event)
  } catch (err) {
    console.error(`Error handling webhook event ${event.type}:`, err)
    // Non-200 makes Stripe retry (with backoff, for up to 3 days) and flags
    // the endpoint in the dashboard. Safe because every handler is idempotent,
    // and needed so a transient DB error never loses an order.
    return NextResponse.json({ error: 'Handler error' }, { status: 500 })
  }

  return NextResponse.json({ received: true })
}

async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  switch (event.type) {
    // The card was authorized: save the order, even if the customer never
    // makes it back to /order/confirm (closed tab, lost connection, ...)
    case 'payment_intent.amount_capturable_updated': {
      const pi = event.data.object as Stripe.PaymentIntent
      if (!pi.metadata?.batchId) {
        console.log(`PaymentIntent ${pi.id} was not created by the shop — skipping`)
        break
      }
      const result = await confirmOrder(pi.id)
      console.log(`Webhook confirmOrder for ${pi.id}: ${result.status}`)
      break
    }

    case 'payment_intent.payment_failed': {
      const pi = event.data.object as Stripe.PaymentIntent
      await updateOrderByPaymentIntent(pi.id, 'failed')
      break
    }

    case 'payment_intent.canceled': {
      const pi = event.data.object as Stripe.PaymentIntent
      await updateOrderByPaymentIntent(pi.id, 'cancelled')
      break
    }

    default:
      break
  }
}

async function updateOrderByPaymentIntent(
  paymentIntentId: string,
  status: 'failed' | 'cancelled'
): Promise<void> {
  const existing = await db.query.orders.findFirst({
    where: (orders, { eq }) => eq(orders.stripePaymentIntentId, paymentIntentId),
  })

  if (!existing) {
    console.log(`No order found for PaymentIntent ${paymentIntentId} — skipping`)
    return
  }

  // Idempotency: only update if current status is still 'authorized'
  if (existing.status !== 'authorized') {
    console.log(
      `Order ${existing.id} already has status '${existing.status}' — skipping webhook update`
    )
    return
  }

  await db
    .update(orders)
    .set({ status })
    .where(eq(orders.id, existing.id))

  console.log(`Updated order ${existing.id} to status '${status}' via webhook`)
}
