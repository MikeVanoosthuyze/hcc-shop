// Order domain logic, used by server components only. Deliberately NOT a
// 'use server' module: every export of such a file becomes a public POST
// endpoint (getOrderWithDetails would leak customer data by order ID).

import { stripe } from '@/lib/stripe'
import { db } from '@/lib/db'
import { orders } from '@/lib/db/schema'
import { getBatchById, getOrderById } from '@/lib/db/queries'
import { checkAndProcessBatch } from '@/lib/domain/batches'
import { isBatchActive } from '@/lib/utils'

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
}

export type ConfirmOrderResult =
  | {
      status: 'ok'
      orderId: string
      batchResult: 'confirmed' | 'pending' | 'deadline_passed'
    }
  // The card was not (or no longer) authorized — nothing to save
  | { status: 'not_authorized' }
  // The batch closed while the customer was paying — the hold was released
  | { status: 'batch_closed' }

const PAYMENT_INTENT_ID = /^pi_[A-Za-z0-9_]+$/
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Persists an order after Stripe redirected back to /order/confirm.
 *
 * Everything in that URL is user-controlled. The PaymentIntent (fetched from
 * Stripe) is the source of truth for which batch was paid for and how much.
 */
export async function confirmOrder(
  input: ConfirmOrderInput
): Promise<ConfirmOrderResult> {
  const paymentIntentId = input.paymentIntentId.trim()
  const customerName = input.customerName.trim()
  const customerEmail = input.customerEmail.trim().toLowerCase()

  if (!PAYMENT_INTENT_ID.test(paymentIntentId)) {
    throw new Error('Invalid PaymentIntent ID')
  }
  if (customerName.length === 0 || customerName.length > 100) {
    throw new Error('Invalid customer name')
  }
  if (customerEmail.length > 254 || !EMAIL.test(customerEmail)) {
    throw new Error('Invalid customer email')
  }

  // Idempotency first: reloading the confirm page must keep working, also
  // after the batch was captured (the PI is then no longer requires_capture).
  const existingOrder = await findOrderByPaymentIntent(paymentIntentId)
  if (existingOrder) {
    const batchResult = await checkAndProcessBatch(existingOrder.batchId)
    return { status: 'ok', orderId: existingOrder.id, batchResult }
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

  if (paymentIntent.status !== 'requires_capture') {
    return { status: 'not_authorized' }
  }

  // The batch comes from the metadata we set in initializeOrder — never from
  // the URL. Otherwise a cheap authorization could be attached to an
  // expensive batch, and only the cheap amount would ever be captured.
  const batch = paymentIntent.metadata.batchId
    ? await getBatchById(paymentIntent.metadata.batchId)
    : undefined

  if (!batch) {
    throw new Error(`No batch found for PaymentIntent ${paymentIntent.id}`)
  }

  if (paymentIntent.amount !== batch.price || paymentIntent.currency !== 'eur') {
    await stripe.paymentIntents.cancel(paymentIntent.id)
    throw new Error(
      `PaymentIntent ${paymentIntent.id} (${paymentIntent.amount} ${paymentIntent.currency}) ` +
        `does not match batch ${batch.id} (${batch.price} eur) — authorization released`
    )
  }

  // The batch may have closed while the customer was paying (deadline passed
  // or minimum reached by someone else). An order saved now would never be
  // captured or released, so release the hold instead.
  if (!isBatchActive(batch)) {
    await stripe.paymentIntents.cancel(paymentIntent.id)
    return { status: 'batch_closed' }
  }

  const [inserted] = await db
    .insert(orders)
    .values({
      batchId: batch.id,
      customerName,
      customerEmail,
      amount: paymentIntent.amount,
      stripePaymentIntentId: paymentIntent.id,
      status: 'authorized',
    })
    // A double submit / concurrent reload may have inserted it already
    .onConflictDoNothing({ target: orders.stripePaymentIntentId })
    .returning()

  const order = inserted ?? (await findOrderByPaymentIntent(paymentIntent.id))
  if (!order) {
    throw new Error(`Failed to save order for PaymentIntent ${paymentIntent.id}`)
  }

  // Immediately check if this order pushed the batch over the MOQ threshold
  const batchResult = await checkAndProcessBatch(batch.id)

  return { status: 'ok', orderId: order.id, batchResult }
}

function findOrderByPaymentIntent(paymentIntentId: string) {
  return db.query.orders.findFirst({
    where: (orders, { eq }) => eq(orders.stripePaymentIntentId, paymentIntentId),
  })
}

export async function getOrderWithDetails(orderId: string) {
  const order = await getOrderById(orderId)
  if (!order) return null
  return order
}
