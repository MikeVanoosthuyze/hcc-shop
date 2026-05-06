'use server'

import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { batches, orders, ALLOWED_SIZES } from '@/lib/db/schema'
import {
  getOrderCountForBatch,
  getOpenExpiredBatches,
} from '@/lib/db/queries'
import type { Batch } from '@/lib/db/schema'

// STUB: replaced in Phase 3 with real Stripe SDK calls
async function capturePaymentIntent(_piId: string): Promise<void> {
  console.log(`[STUB] Would capture PaymentIntent: ${_piId}`)
}

async function cancelPaymentIntent(_piId: string): Promise<void> {
  console.log(`[STUB] Would cancel PaymentIntent: ${_piId}`)
}

export async function confirmBatch(batchId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const batch = await tx.query.batches.findFirst({
      where: (batches, { eq }) => eq(batches.id, batchId),
    })

    if (!batch) throw new Error(`Batch not found: ${batchId}`)
    if (batch.status !== 'open') {
      console.log(`Batch ${batchId} is already ${batch.status} — skipping`)
      return
    }

    const authorizedOrders = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.batchId, batchId), eq(orders.status, 'authorized')))

    for (const order of authorizedOrders) {
      await capturePaymentIntent(order.stripePaymentIntentId)
      await tx
        .update(orders)
        .set({ status: 'captured' })
        .where(eq(orders.id, order.id))
    }

    await tx
      .update(batches)
      .set({ status: 'confirmed' })
      .where(eq(batches.id, batchId))
  })
}

export async function failBatch(batchId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const batch = await tx.query.batches.findFirst({
      where: (batches, { eq }) => eq(batches.id, batchId),
    })

    if (!batch) throw new Error(`Batch not found: ${batchId}`)
    if (batch.status !== 'open') {
      console.log(`Batch ${batchId} is already ${batch.status} — skipping`)
      return
    }

    const authorizedOrders = await tx
      .select()
      .from(orders)
      .where(and(eq(orders.batchId, batchId), eq(orders.status, 'authorized')))

    for (const order of authorizedOrders) {
      await cancelPaymentIntent(order.stripePaymentIntentId)
      await tx
        .update(orders)
        .set({ status: 'cancelled' })
        .where(eq(orders.id, order.id))
    }

    await tx
      .update(batches)
      .set({ status: 'failed' })
      .where(eq(batches.id, batchId))
  })
}

export async function checkAndProcessBatch(
  batchId: string
): Promise<'confirmed' | 'pending' | 'deadline_passed'> {
  const batch = await db.query.batches.findFirst({
    where: (batches, { eq }) => eq(batches.id, batchId),
  })

  if (!batch || batch.status !== 'open') return 'pending'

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

export async function processExpiredBatches(): Promise<{
  confirmed: number
  failed: number
}> {
  const expiredBatches = await getOpenExpiredBatches()

  let confirmed = 0
  let failed = 0

  for (const batch of expiredBatches) {
    const orderCount = await getOrderCountForBatch(batch.id)

    if (orderCount >= batch.minQuantity) {
      await confirmBatch(batch.id)
      confirmed++
    } else {
      await failBatch(batch.id)
      failed++
    }
  }

  return { confirmed, failed }
}

type CreateBatchInput = {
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
      minQuantity: input.minQuantity ?? 5,
      deadline: input.deadline,
      status: 'open',
    })
    .returning()

  return batch
}
