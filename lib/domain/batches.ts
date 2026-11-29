// Batch domain logic. Deliberately NOT a 'use server' module: every export of
// a 'use server' file becomes a public POST endpoint. Admin entry points live
// in lib/actions/batches.ts and check the session before calling in here.
//
// How a batch is settled:
// 1. Decide: one atomic UPDATE flips the batch from 'open' to 'confirmed' or
//    'failed'. Only one caller can win, so concurrent calls cannot both decide.
// 2. Settle: every 'authorized' order of a decided batch is captured
//    (confirmed) or released (failed), one by one, with no DB transaction
//    around the Stripe calls. When a Stripe call fails, the PaymentIntent's
//    real state decides what is stored; anything still unresolved stays
//    'authorized' and is retried by the cron (processExpiredBatches).

import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { batches, orders, ALLOWED_SIZES } from '@/lib/db/schema'
import {
  getOrderCountForBatch,
  getOpenExpiredBatches,
  getUnsettledBatchIds,
} from '@/lib/db/queries'
import type { Batch, Order, OrderStatus } from '@/lib/db/schema'
import { stripe } from '@/lib/stripe'

export type SettleResult = {
  /** Orders captured or released in this run */
  settled: number
  /** Orders that could not be settled — left 'authorized' for a retry */
  errors: number
}

type DecidedStatus = 'confirmed' | 'failed'

/** Only moves an order out of 'authorized', so repeated calls are harmless. */
async function setOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  await db
    .update(orders)
    .set({ status })
    .where(and(eq(orders.id, orderId), eq(orders.status, 'authorized')))
}

/** Returns true when the order is settled, false when it needs a retry. */
async function settleOrder(order: Order, batchStatus: DecidedStatus): Promise<boolean> {
  const piId = order.stripePaymentIntentId

  try {
    if (batchStatus === 'confirmed') {
      await stripe.paymentIntents.capture(piId)
      await setOrderStatus(order.id, 'captured')
    } else {
      await stripe.paymentIntents.cancel(piId)
      await setOrderStatus(order.id, 'cancelled')
    }
    return true
  } catch (err) {
    // The call can fail because an earlier attempt already went through
    // (e.g. capture succeeded but the DB update did not), because another
    // request settled it concurrently, or because the authorization expired.
    // Stripe's actual state decides.
    const actual = await stripe.paymentIntents.retrieve(piId).catch(() => null)

    if (actual?.status === 'succeeded') {
      await setOrderStatus(order.id, 'captured')
      if (batchStatus === 'failed') {
        console.error(
          `[batches] Order ${order.id} was captured although batch ${order.batchId} failed — refund manually`
        )
      }
      return true
    }

    if (actual?.status === 'canceled') {
      // In a confirmed batch this means the authorization expired or was
      // released: the customer was not charged, so the order failed.
      await setOrderStatus(order.id, batchStatus === 'confirmed' ? 'failed' : 'cancelled')
      return true
    }

    console.error(
      `[batches] Could not ${batchStatus === 'confirmed' ? 'capture' : 'cancel'} ` +
        `order ${order.id} (${piId}, Stripe status: ${actual?.status ?? 'unknown'}) — will retry:`,
      err
    )
    return false
  }
}

/**
 * Captures (confirmed batch) or releases (failed batch) every order that is
 * still 'authorized'. Safe to call repeatedly and concurrently.
 */
export async function settleBatchOrders(batchId: string): Promise<SettleResult> {
  const batch = await db.query.batches.findFirst({
    where: (batches, { eq }) => eq(batches.id, batchId),
  })
  if (!batch) throw new Error(`Batch not found: ${batchId}`)
  if (batch.status === 'open') return { settled: 0, errors: 0 }

  const authorizedOrders = await db
    .select()
    .from(orders)
    .where(and(eq(orders.batchId, batchId), eq(orders.status, 'authorized')))

  const result: SettleResult = { settled: 0, errors: 0 }

  for (const order of authorizedOrders) {
    try {
      if (await settleOrder(order, batch.status)) result.settled++
      else result.errors++
    } catch (err) {
      // e.g. the database is unreachable — keep going with the other orders
      console.error(`[batches] Failed to settle order ${order.id}:`, err)
      result.errors++
    }
  }

  return result
}

/**
 * Atomically moves the batch from 'open' to `to`. Returns normally when this
 * call made the decision or the batch already had that status (a retry);
 * throws when the batch was decided the other way.
 */
async function decideBatch(batchId: string, to: DecidedStatus): Promise<void> {
  const [claimed] = await db
    .update(batches)
    .set({ status: to })
    .where(and(eq(batches.id, batchId), eq(batches.status, 'open')))
    .returning({ id: batches.id })

  if (claimed) return

  const batch = await db.query.batches.findFirst({
    where: (batches, { eq }) => eq(batches.id, batchId),
  })
  if (!batch) throw new Error(`Batch not found: ${batchId}`)
  if (batch.status !== to) {
    throw new Error(`Batch ${batchId} is already ${batch.status} — cannot mark it ${to}`)
  }
}

/** Confirms the batch and captures its authorized orders. */
export async function confirmBatch(batchId: string): Promise<SettleResult> {
  await decideBatch(batchId, 'confirmed')
  return settleBatchOrders(batchId)
}

/** Fails the batch and releases its authorized orders. */
export async function failBatch(batchId: string): Promise<SettleResult> {
  await decideBatch(batchId, 'failed')
  return settleBatchOrders(batchId)
}

export async function checkAndProcessBatch(
  batchId: string
): Promise<'confirmed' | 'pending' | 'deadline_passed'> {
  const batch = await db.query.batches.findFirst({
    where: (batches, { eq }) => eq(batches.id, batchId),
  })

  if (!batch) return 'pending'

  if (batch.status !== 'open') {
    // An order can be saved just as the batch closes: settle it right away
    // instead of leaving it 'authorized' until the next cron run.
    await settleBatchOrders(batchId)
    return batch.status === 'confirmed' ? 'confirmed' : 'deadline_passed'
  }

  const orderCount = await getOrderCountForBatch(batchId)

  if (orderCount >= batch.minQuantity) {
    await confirmBatch(batchId)
    return 'confirmed'
  }

  if (batch.deadline < new Date()) {
    await failBatch(batchId)
    return 'deadline_passed'
  }

  return 'pending'
}

export type ProcessBatchesResult = {
  confirmed: number
  failed: number
  /** Orders settled by retrying earlier decided batches */
  retried: number
  /** Batches or orders that still need attention (retried next run) */
  errors: number
}

/**
 * Called hourly by the cron. Decides expired open batches, then retries any
 * decided batch that still has authorized orders. One failing batch never
 * blocks the others.
 */
export async function processExpiredBatches(): Promise<ProcessBatchesResult> {
  const result: ProcessBatchesResult = { confirmed: 0, failed: 0, retried: 0, errors: 0 }
  const decidedThisRun = new Set<string>()

  for (const batch of await getOpenExpiredBatches()) {
    decidedThisRun.add(batch.id)
    try {
      const orderCount = await getOrderCountForBatch(batch.id)
      const settle =
        orderCount >= batch.minQuantity
          ? await confirmBatch(batch.id)
          : await failBatch(batch.id)

      if (orderCount >= batch.minQuantity) result.confirmed++
      else result.failed++
      result.errors += settle.errors
    } catch (err) {
      console.error(`[batches] Failed to process expired batch ${batch.id}:`, err)
      result.errors++
    }
  }

  // Batches decided in an earlier run (or by a customer request / the admin)
  // that still have authorized orders. Batches just handled above are left
  // for the next run, so a failing order is tried once per run.
  for (const batchId of await getUnsettledBatchIds()) {
    if (decidedThisRun.has(batchId)) continue
    try {
      const settle = await settleBatchOrders(batchId)
      result.retried += settle.settled
      result.errors += settle.errors
    } catch (err) {
      console.error(`[batches] Failed to retry batch ${batchId}:`, err)
      result.errors++
    }
  }

  return result
}

export type CreateBatchInput = {
  variantId: string
  size: string
  price: number
  minQuantity?: number
  deadline: Date
}

export async function createBatch(input: CreateBatchInput): Promise<Batch> {
  if (!ALLOWED_SIZES.includes(input.size as never)) {
    throw new Error(`Invalid size: ${input.size}`)
  }

  if (!Number.isInteger(input.price) || input.price <= 0) {
    throw new Error('Price must be a positive amount in cents')
  }

  const minQuantity = input.minQuantity ?? 5
  if (!Number.isInteger(minQuantity) || minQuantity < 1 || minQuantity > 100) {
    throw new Error('Minimum quantity must be a whole number between 1 and 100')
  }

  if (input.deadline <= new Date()) {
    throw new Error('Deadline must be in the future')
  }

  const sixDaysFromNow = new Date()
  sixDaysFromNow.setDate(sixDaysFromNow.getDate() + 6)
  if (input.deadline > sixDaysFromNow) {
    throw new Error('Deadline cannot be more than 6 days from now (Stripe authorization window)')
  }

  const [batch] = await db
    .insert(batches)
    .values({
      variantId: input.variantId,
      size: input.size,
      price: input.price,
      minQuantity,
      deadline: input.deadline,
      status: 'open',
    })
    .returning()

  return batch
}
