// Batch domain logic. Deliberately NOT a 'use server' module: every export of
// a 'use server' file becomes a public POST endpoint. Admin entry points live
// in lib/actions/batches.ts and check the session before calling in here.
//
// How a batch is settled:
// 0. Collect: the batch stays open until its deadline, also after reaching
//    its minimum, so more people can join (the admin can confirm earlier).
// 1. Decide: one atomic UPDATE flips the batch from 'open' to 'confirmed' or
//    'failed'. Only one caller can win, so concurrent calls cannot both decide.
// 2. Settle: every 'authorized' order of a decided batch is captured
//    (confirmed) or released (failed), one by one, with no DB transaction
//    around the Stripe calls. When a Stripe call fails, the PaymentIntent's
//    real state decides what is stored; anything still unresolved stays
//    'authorized' and is retried by the cron (processExpiredBatches).
// 3. Refund the fee surplus: customers pay a price that covers the Stripe fee
//    of the most expensive card (lib/pricing.ts). After capture, the fee
//    Stripe actually charged is known, and everything above it and the
//    selling price is refunded. Also retried by the cron until done.

import { and, eq, isNull } from 'drizzle-orm'
import type Stripe from 'stripe'
import { db } from '@/lib/db'
import { batches, orders, ALLOWED_SIZES } from '@/lib/db/schema'
import {
  getOrderCountForBatch,
  getOpenExpiredBatches,
  getUnnotifiedConfirmedBatchIds,
  getUnsettledBatchIds,
} from '@/lib/db/queries'
import type { Batch, Order, OrderStatus } from '@/lib/db/schema'
import { stripe } from '@/lib/stripe'
import { feeSurplus, shopPrice } from '@/lib/pricing'
import { notifyBatchConfirmed } from '@/lib/domain/notifications'

/** Marks our own surplus refunds, so a retry never refunds twice */
const FEE_SURPLUS_REFUND = 'stripe_fee_surplus'

export type SettleResult = {
  /** Orders captured or released in this run */
  settled: number
  /** Captured orders whose fee surplus was refunded (or had none) in this run */
  refunded: number
  /** Captures, releases or refunds that failed — retried by the cron */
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
 * Refunds what the customer paid above the selling price and the fee Stripe
 * actually charged for their card. Returns true when done (also when there was
 * nothing to refund), false when it needs a retry. Never refunds twice: the
 * refund is tagged, and a retry first looks for an earlier one.
 * Exported for testing against Stripe test mode; settleBatchOrders calls it.
 */
export async function refundFeeSurplus(order: Order, sellingPrice: number): Promise<boolean> {
  const piId = order.stripePaymentIntentId

  try {
    const paymentIntent = await stripe.paymentIntents.retrieve(piId, {
      expand: ['latest_charge.balance_transaction'],
    })
    const charge = paymentIntent.latest_charge as Stripe.Charge | null
    const txn = charge?.balance_transaction as Stripe.BalanceTransaction | string | null | undefined

    if (paymentIntent.status !== 'succeeded' || !charge || !txn || typeof txn === 'string') {
      console.error(`[batches] Order ${order.id} (${piId}) has no captured payment with a fee yet — will retry`)
      return false
    }
    if (txn.currency !== 'eur') {
      throw new Error(`Unexpected payout currency: ${txn.currency}`)
    }

    let refund = 0
    // Anything refunded already: ours from an attempt whose DB update failed,
    // or a manual refund from the Stripe dashboard
    const earlier =
      charge.amount_refunded > 0
        ? (await stripe.refunds.list({ payment_intent: piId, limit: 100 })).data.find(
            r => r.metadata?.purpose === FEE_SURPLUS_REFUND && r.status !== 'failed' && r.status !== 'canceled'
          )
        : undefined

    if (earlier) {
      refund = earlier.amount
    } else {
      const left = charge.amount_captured - charge.amount_refunded
      refund = Math.min(feeSurplus(charge.amount_captured, sellingPrice, txn.fee), left)
      if (refund > 0) {
        await stripe.refunds.create(
          { payment_intent: piId, amount: refund, metadata: { purpose: FEE_SURPLUS_REFUND, orderId: order.id } },
          { idempotencyKey: `fee-surplus-${order.id}` }
        )
      } else {
        refund = 0
      }
    }

    await db
      .update(orders)
      .set({ stripeFee: txn.fee, feeRefund: refund })
      .where(and(eq(orders.id, order.id), isNull(orders.feeRefund)))
    return true
  } catch (err) {
    console.error(`[batches] Could not refund the fee surplus of order ${order.id} (${piId}) — will retry:`, err)
    return false
  }
}

/**
 * Captures (confirmed batch) or releases (failed batch) every order that is
 * still 'authorized', then refunds the fee surplus of the captured orders.
 * Safe to call repeatedly and concurrently.
 */
export async function settleBatchOrders(batchId: string): Promise<SettleResult> {
  const batch = await db.query.batches.findFirst({
    where: (batches, { eq }) => eq(batches.id, batchId),
  })
  if (!batch) throw new Error(`Batch not found: ${batchId}`)
  if (batch.status === 'open') return { settled: 0, refunded: 0, errors: 0 }

  const authorizedOrders = await db
    .select()
    .from(orders)
    .where(and(eq(orders.batchId, batchId), eq(orders.status, 'authorized')))

  const result: SettleResult = { settled: 0, refunded: 0, errors: 0 }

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

  // Batches from before fee refunds existed have no selling price
  const sellingPrice = batch.sellingPrice
  if (batch.status === 'confirmed' && sellingPrice !== null) {
    const toRefund = await db
      .select()
      .from(orders)
      .where(and(eq(orders.batchId, batchId), eq(orders.status, 'captured'), isNull(orders.feeRefund)))

    // In parallel: the customer whose order completed the batch is waiting
    const done = await Promise.all(toRefund.map(order => refundFeeSurplus(order, sellingPrice)))
    result.refunded += done.filter(Boolean).length
    result.errors += done.filter(ok => !ok).length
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

/**
 * Confirms the batch, captures its authorized orders and e-mails HCC what to
 * order at Gobik (a failed e-mail is retried by the cron).
 */
export async function confirmBatch(batchId: string): Promise<SettleResult> {
  await decideBatch(batchId, 'confirmed')
  const result = await settleBatchOrders(batchId)
  await notifyBatchConfirmed(batchId)
  return result
}

/** Fails the batch and releases its authorized orders. */
export async function failBatch(batchId: string): Promise<SettleResult> {
  await decideBatch(batchId, 'failed')
  return settleBatchOrders(batchId)
}

/**
 * Called after an order is saved. A batch stays open until its deadline,
 * also once the minimum is reached, so more people can join; it is decided
 * at the deadline by the cron (or by the first request after it). The admin
 * can confirm earlier from the batch page.
 */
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

  if (batch.deadline >= new Date()) return 'pending'

  const orderCount = await getOrderCountForBatch(batchId)
  if (orderCount >= batch.minQuantity) {
    await confirmBatch(batchId)
    return 'confirmed'
  }

  await failBatch(batchId)
  return 'deadline_passed'
}

export type ProcessBatchesResult = {
  confirmed: number
  failed: number
  /** Orders settled by retrying earlier decided batches */
  retried: number
  /** Fee surpluses refunded (or found to be zero) */
  refunded: number
  /** E-mails to HCC about confirmed batches sent by retrying earlier failures */
  notified: number
  /** Batches, orders or e-mails that still need attention (retried next run) */
  errors: number
}

/**
 * Called hourly by the cron. Decides expired open batches, then retries any
 * decided batch that still has authorized orders. One failing batch never
 * blocks the others.
 */
export async function processExpiredBatches(): Promise<ProcessBatchesResult> {
  const result: ProcessBatchesResult = { confirmed: 0, failed: 0, retried: 0, refunded: 0, notified: 0, errors: 0 }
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
      result.refunded += settle.refunded
      result.errors += settle.errors
    } catch (err) {
      console.error(`[batches] Failed to process expired batch ${batch.id}:`, err)
      result.errors++
    }
  }

  // Batches decided in an earlier run (or by a customer request / the admin)
  // that still have authorized orders or fee surpluses to refund. Batches
  // just handled above are left for the next run, so a failing order is
  // tried once per run.
  for (const batchId of await getUnsettledBatchIds()) {
    if (decidedThisRun.has(batchId)) continue
    try {
      const settle = await settleBatchOrders(batchId)
      result.retried += settle.settled
      result.refunded += settle.refunded
      result.errors += settle.errors
    } catch (err) {
      console.error(`[batches] Failed to retry batch ${batchId}:`, err)
      result.errors++
    }
  }

  // Confirmed batches whose e-mail to HCC failed earlier (or was sent before
  // e-mail was set up)
  for (const batchId of await getUnnotifiedConfirmedBatchIds()) {
    if (decidedThisRun.has(batchId)) continue
    const notify = await notifyBatchConfirmed(batchId)
    if (notify === 'sent') result.notified++
    if (notify === 'failed') result.errors++
  }

  return result
}

export type CreateBatchInput = {
  variantId: string
  size: string
  /** What HCC must receive per item, in euro-cents; the shop price is derived from it */
  sellingPrice: number
  minQuantity?: number
  deadline: Date
}

export async function createBatch(input: CreateBatchInput): Promise<Batch> {
  if (!ALLOWED_SIZES.includes(input.size as never)) {
    throw new Error(`Invalid size: ${input.size}`)
  }

  if (!Number.isInteger(input.sellingPrice) || input.sellingPrice <= 0) {
    throw new Error('Selling price must be a positive amount in cents')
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
      price: shopPrice(input.sellingPrice),
      sellingPrice: input.sellingPrice,
      minQuantity,
      deadline: input.deadline,
      status: 'open',
    })
    .returning()

  return batch
}
