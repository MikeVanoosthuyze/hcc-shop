'use server'

import { stripe } from '@/lib/stripe'
import { db } from '@/lib/db'
import { orders } from '@/lib/db/schema'
import { getBatchById, getOrderById } from '@/lib/db/queries'
import { checkAndProcessBatch } from '@/lib/actions/batches'

type InitializeOrderResult = {
  clientSecret: string
  paymentIntentId: string
  batchId: string
}

export async function initializeOrder(
  batchId: string
): Promise<InitializeOrderResult> {
  const batch = await getBatchById(batchId)

  if (!batch) {
    throw new Error('Batch not found')
  }

  if (batch.status !== 'open') {
    throw new Error(`This batch is no longer accepting orders (status: ${batch.status})`)
  }

  if (new Date(batch.deadline) <= new Date()) {
    throw new Error('This batch has passed its deadline')
  }

  const paymentIntent = await stripe.paymentIntents.create({
    amount: batch.price,
    currency: 'eur',
    capture_method: 'manual',
    metadata: {
      batchId: batch.id,
      variantName: batch.variant.name,
      productName: batch.variant.product.name,
      size: batch.size,
    },
  })

  if (!paymentIntent.client_secret) {
    throw new Error('Failed to create PaymentIntent: no client_secret returned')
  }

  return {
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id,
    batchId,
  }
}

type ConfirmOrderInput = {
  paymentIntentId: string
  customerName: string
  customerEmail: string
  batchId: string
}

type ConfirmOrderResult = {
  orderId: string
  batchResult: 'confirmed' | 'pending' | 'deadline_passed'
}

export async function confirmOrder(
  input: ConfirmOrderInput
): Promise<ConfirmOrderResult> {
  const { paymentIntentId, customerName, customerEmail, batchId } = input

  // Verify the PaymentIntent with Stripe — do not trust client-provided data alone
  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

  if (paymentIntent.status !== 'requires_capture') {
    throw new Error(
      `PaymentIntent is not in requires_capture state (got: ${paymentIntent.status})`
    )
  }

  // Idempotency: if an order for this PI already exists, return it
  const existingOrder = await db.query.orders.findFirst({
    where: (orders, { eq }) => eq(orders.stripePaymentIntentId, paymentIntentId),
  })

  if (existingOrder) {
    const batchResult = await checkAndProcessBatch(batchId)
    return { orderId: existingOrder.id, batchResult }
  }

  // Fetch batch to snapshot the price (never trust client-provided amount)
  const batch = await getBatchById(batchId)
  if (!batch) throw new Error('Batch not found')

  // Save the order
  const [order] = await db
    .insert(orders)
    .values({
      batchId,
      customerName: customerName.trim(),
      customerEmail: customerEmail.toLowerCase().trim(),
      amount: batch.price,
      stripePaymentIntentId: paymentIntentId,
      status: 'authorized',
    })
    .returning()

  // Immediately check if this order pushed the batch over the MOQ threshold
  const batchResult = await checkAndProcessBatch(batchId)

  return { orderId: order.id, batchResult }
}

export async function getOrderWithDetails(orderId: string) {
  const order = await getOrderById(orderId)
  if (!order) return null
  return order
}
