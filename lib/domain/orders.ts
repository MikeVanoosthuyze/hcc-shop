// Order domain logic. Deliberately NOT a 'use server' module: every export of
// such a file becomes a public POST endpoint (getOrderWithDetails would leak
// customer data by order ID). The one customer-facing action lives in
// lib/actions/checkout.ts.
//
// Checkout flow:
// 1. initializeOrder      — page load: PaymentIntent (manual capture) with the
//                           batch in its metadata
// 2. saveCustomerDetails  — on submit, before the card is authorized: name and
//                           email are stored on the PaymentIntent
// 3. confirmOrder         — after authorization, from the Stripe webhook
//                           (payment_intent.amount_capturable_updated) AND from
//                           the /order/confirm redirect, whichever comes first.
//                           Everything it needs is on the PaymentIntent, so an
//                           order is saved even if the customer closes the tab.

import { timingSafeEqual } from 'node:crypto'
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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Normalizes and validates customer input; throws on invalid values. */
export function validateCustomerDetails(name: unknown, email: unknown) {
  const customerName = typeof name === 'string' ? name.trim() : ''
  const customerEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

  if (customerName.length === 0 || customerName.length > 100) {
    throw new Error('Invalid customer name')
  }
  if (customerEmail.length > 254 || !EMAIL.test(customerEmail)) {
    throw new Error('Invalid customer email')
  }

  return { customerName, customerEmail }
}

// PaymentIntent states before the card is authorized
const NOT_YET_AUTHORIZED = new Set(['requires_payment_method', 'requires_confirmation', 'requires_action'])

function sameSecret(a: string, b: string): boolean {
  const bufA = Buffer.from(a)
  const bufB = Buffer.from(b)
  return bufA.length === bufB.length && timingSafeEqual(bufA, bufB)
}

/**
 * Stores the customer's name and email on the PaymentIntent, right before
 * the browser authorizes the card. Called from a public Server Action, so the
 * caller must prove it holds the PaymentIntent's client secret.
 */
export async function saveCustomerDetails(input: {
  clientSecret: unknown
  customerName: unknown
  customerEmail: unknown
}): Promise<'ok' | 'batch_closed'> {
  const { customerName, customerEmail } = validateCustomerDetails(
    input.customerName,
    input.customerEmail
  )

  const clientSecret = typeof input.clientSecret === 'string' ? input.clientSecret : ''
  const paymentIntentId = clientSecret.split('_secret_')[0]
  if (!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
    throw new Error('Invalid client secret')
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

  if (!paymentIntent.client_secret || !sameSecret(paymentIntent.client_secret, clientSecret)) {
    throw new Error('Invalid client secret')
  }
  if (!NOT_YET_AUTHORIZED.has(paymentIntent.status)) {
    throw new Error(`PaymentIntent ${paymentIntent.id} is already ${paymentIntent.status}`)
  }

  // Tell the customer before their card is touched
  const batch = paymentIntent.metadata.batchId
    ? await getBatchById(paymentIntent.metadata.batchId)
    : undefined
  if (!batch) throw new Error(`No batch found for PaymentIntent ${paymentIntent.id}`)
  if (!isBatchActive(batch)) return 'batch_closed'

  await stripe.paymentIntents.update(paymentIntent.id, {
    metadata: { customerName, customerEmail },
  })

  return 'ok'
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

/**
 * Saves the order for an authorized PaymentIntent. Idempotent: the webhook
 * and the /order/confirm redirect both call it, possibly at the same time.
 *
 * The PaymentIntent (fetched from Stripe) is the only source of truth for the
 * batch, the amount and the customer — never the redirect URL.
 */
export async function confirmOrder(paymentIntentId: string): Promise<ConfirmOrderResult> {
  if (!/^pi_[A-Za-z0-9]+$/.test(paymentIntentId)) {
    throw new Error('Invalid PaymentIntent ID')
  }

  // Idempotency first: reloading the confirm page must keep working, also
  // after the batch was captured (the PI is then no longer requires_capture).
  const existingOrder = await findOrderByPaymentIntent(paymentIntentId)
  if (existingOrder) {
    const batchResult = await checkAndProcessBatch(existingOrder.batchId)
    return { status: 'ok', orderId: existingOrder.id, batchResult }
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId)

  // The batch comes from the metadata we set in initializeOrder. Otherwise a
  // cheap authorization could be attached to an expensive batch, and only
  // the cheap amount would ever be captured.
  const batch = paymentIntent.metadata.batchId
    ? await getBatchById(paymentIntent.metadata.batchId)
    : undefined

  if (!batch) {
    throw new Error(`No batch found for PaymentIntent ${paymentIntent.id}`)
  }

  if (paymentIntent.status !== 'requires_capture') {
    // Released by an earlier call (e.g. the webhook) because the batch closed
    if (paymentIntent.status === 'canceled' && !isBatchActive(batch)) {
      return { status: 'batch_closed' }
    }
    return { status: 'not_authorized' }
  }

  if (paymentIntent.amount !== batch.price || paymentIntent.currency !== 'eur') {
    await stripe.paymentIntents.cancel(paymentIntent.id)
    throw new Error(
      `PaymentIntent ${paymentIntent.id} (${paymentIntent.amount} ${paymentIntent.currency}) ` +
        `does not match batch ${batch.id} (${batch.price} eur) — authorization released`
    )
  }

  let customer: { customerName: string; customerEmail: string }
  try {
    customer = validateCustomerDetails(
      paymentIntent.metadata.customerName,
      paymentIntent.metadata.customerEmail
    )
  } catch {
    // Without a name and email the order cannot be fulfilled. Release the
    // hold rather than keep money blocked for an order nobody can trace.
    await stripe.paymentIntents.cancel(paymentIntent.id)
    throw new Error(
      `PaymentIntent ${paymentIntent.id} has no valid customer details — authorization released`
    )
  }

  // The batch may have closed while the customer was paying (deadline passed
  // or minimum reached by someone else). An order saved now would only be
  // settled by the cron, so release the hold instead.
  if (!isBatchActive(batch)) {
    await stripe.paymentIntents.cancel(paymentIntent.id)
    return { status: 'batch_closed' }
  }

  const [inserted] = await db
    .insert(orders)
    .values({
      batchId: batch.id,
      customerName: customer.customerName,
      customerEmail: customer.customerEmail,
      amount: paymentIntent.amount,
      stripePaymentIntentId: paymentIntent.id,
      status: 'authorized',
    })
    // The webhook and the redirect can race to insert the same order
    .onConflictDoNothing({ target: orders.stripePaymentIntentId })
    .returning()

  const order = inserted ?? (await findOrderByPaymentIntent(paymentIntent.id))
  if (!order) {
    throw new Error(`Failed to save order for PaymentIntent ${paymentIntent.id}`)
  }

  // Settles right away if the batch closed in the meantime (see checkAndProcessBatch)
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
