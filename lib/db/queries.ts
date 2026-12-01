import { count, sum, inArray, eq, and, or, lt, gte, asc, isNull, isNotNull, sql } from 'drizzle-orm'
import { db } from './index'
import { batches, orders, events } from './schema'
import type { Batch, OrderStatus } from './schema'

export async function getProducts() {
  const productsWithVariants = await db.query.products.findMany({
    with: {
      variants: {
        with: {
          batches: {
            where: (batches, { ne }) => ne(batches.status, 'failed'),
          },
        },
        orderBy: (variants, { asc }) => [asc(variants.createdAt)],
      },
    },
    orderBy: (products, { asc }) => [asc(products.sortOrder), asc(products.name)],
  })

  const batchIds = productsWithVariants.flatMap(p =>
    p.variants.flatMap(v => v.batches.map(b => b.id))
  )
  const counts = await getOrderCountsForBatches(batchIds)

  return productsWithVariants.map(product => ({
    ...product,
    variants: product.variants.map(variant => ({
      ...variant,
      batches: variant.batches.map(batch => ({
        ...batch,
        orderCount: counts[batch.id] ?? 0,
      })),
    })),
  }))
}

export async function getProductBySlug(slug: string) {
  const product = await db.query.products.findFirst({
    where: (products, { eq }) => eq(products.slug, slug),
    with: {
      variants: {
        with: {
          batches: {
            where: (batches, { ne }) => ne(batches.status, 'failed'),
          },
        },
        orderBy: (variants, { asc }) => [asc(variants.createdAt)],
      },
    },
  })

  if (!product) return null

  const batchIds = product.variants.flatMap(v => v.batches.map(b => b.id))
  const counts = await getOrderCountsForBatches(batchIds)

  return {
    ...product,
    variants: product.variants.map(variant => ({
      ...variant,
      batches: variant.batches.map(batch => ({
        ...batch,
        orderCount: counts[batch.id] ?? 0,
      })),
    })),
  }
}

export async function getBatchById(id: string) {
  return db.query.batches.findFirst({
    where: (batches, { eq }) => eq(batches.id, id),
    with: {
      variant: {
        with: {
          product: true,
        },
      },
    },
  })
}

export async function getOrderById(id: string) {
  return db.query.orders.findFirst({
    where: (orders, { eq }) => eq(orders.id, id),
    with: {
      batch: {
        with: {
          variant: {
            with: {
              product: true,
            },
          },
        },
      },
    },
  })
}

export async function getOrderCountForBatch(batchId: string): Promise<number> {
  const result = await db
    .select({ count: count() })
    .from(orders)
    .where(
      and(
        eq(orders.batchId, batchId),
        inArray(orders.status, ['authorized', 'captured'])
      )
    )
  return result[0]?.count ?? 0
}

export async function getOrderCountsForBatches(
  batchIds: string[]
): Promise<Record<string, number>> {
  if (batchIds.length === 0) return {}

  const results = await db
    .select({ batchId: orders.batchId, count: count() })
    .from(orders)
    .where(
      and(
        inArray(orders.batchId, batchIds),
        inArray(orders.status, ['authorized', 'captured'])
      )
    )
    .groupBy(orders.batchId)

  return Object.fromEntries(results.map(r => [r.batchId, r.count]))
}

export async function getOpenExpiredBatches(): Promise<Batch[]> {
  return db
    .select()
    .from(batches)
    .where(and(eq(batches.status, 'open'), lt(batches.deadline, new Date())))
}

/**
 * Batches that are already decided (confirmed/failed) but still have orders
 * in 'authorized' (a capture/cancel failed earlier, or an order was saved
 * just as the batch closed), or captured orders whose fee surplus has not
 * been refunded yet. The cron retries these.
 */
export async function getUnsettledBatchIds(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ id: batches.id })
    .from(batches)
    .innerJoin(orders, eq(orders.batchId, batches.id))
    .where(
      or(
        and(
          inArray(batches.status, ['confirmed', 'failed']),
          eq(orders.status, 'authorized')
        ),
        and(
          eq(batches.status, 'confirmed'),
          isNotNull(batches.sellingPrice),
          eq(orders.status, 'captured'),
          isNull(orders.feeRefund)
        )
      )
    )
  return rows.map(r => r.id)
}

/**
 * Confirmed batches HCC has not been e-mailed about yet. Only recent ones
 * (deadline at most 14 days ago), so setting up e-mail later does not flood
 * the inbox with old batches.
 */
export async function getUnnotifiedConfirmedBatchIds(): Promise<string[]> {
  const fourteenDaysAgo = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
  const rows = await db
    .select({ id: batches.id })
    .from(batches)
    .where(
      and(
        eq(batches.status, 'confirmed'),
        isNull(batches.notifiedAt),
        gte(batches.deadline, fourteenDaysAgo)
      )
    )
  return rows.map(r => r.id)
}

export async function getOrdersForBatch(
  batchId: string,
  statusFilter?: OrderStatus | OrderStatus[]
) {
  const statusCondition = statusFilter
    ? Array.isArray(statusFilter)
      ? inArray(orders.status, statusFilter)
      : eq(orders.status, statusFilter)
    : undefined

  return db
    .select()
    .from(orders)
    .where(
      statusCondition
        ? and(eq(orders.batchId, batchId), statusCondition)
        : eq(orders.batchId, batchId)
    )
    .orderBy(orders.createdAt)
}

export async function getAllBatchesWithCounts({ page = 1, pageSize = 10 } = {}) {
  const offset = (page - 1) * pageSize

  const [pageBatches, totalResult] = await Promise.all([
    db.query.batches.findMany({
      with: { variant: { with: { product: true } } },
      orderBy: (batches, { desc }) => [desc(batches.createdAt)],
      limit: pageSize,
      offset,
    }),
    db.select({ count: count() }).from(batches),
  ])

  const batchIds = pageBatches.map(b => b.id)
  const counts = await getOrderCountsForBatches(batchIds)
  const total = totalResult[0]?.count ?? 0

  return {
    items: pageBatches.map(batch => ({ ...batch, orderCount: counts[batch.id] ?? 0 })),
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function getProductsWithVariants() {
  return db.query.products.findMany({
    with: { variants: { orderBy: (variants, { asc }) => [asc(variants.createdAt)] } },
    orderBy: (products, { asc }) => [asc(products.collection), asc(products.sortOrder), asc(products.name)],
  })
}

export async function getAdminStats() {
  const openBatches = await db
    .select({ count: count() })
    .from(batches)
    .where(eq(batches.status, 'open'))

  const authorizedTotal = await db
    .select({ total: sum(orders.amount) })
    .from(orders)
    .where(eq(orders.status, 'authorized'))

  // What customers actually paid: the captured amount minus the refunded
  // fee surplus
  const capturedTotal = await db
    .select({ total: sum(sql<number>`${orders.amount} - coalesce(${orders.feeRefund}, 0)`) })
    .from(orders)
    .where(eq(orders.status, 'captured'))

  const ordersByStatus = await db
    .select({ status: orders.status, count: count() })
    .from(orders)
    .groupBy(orders.status)

  return {
    openBatches: openBatches[0]?.count ?? 0,
    authorizedAmount: Number(authorizedTotal[0]?.total ?? 0),
    capturedAmount: Number(capturedTotal[0]?.total ?? 0),
    ordersByStatus: Object.fromEntries(
      ordersByStatus.map(r => [r.status, r.count])
    ),
  }
}

export async function getAllEvents() {
  return db.select().from(events).orderBy(asc(events.date))
}

export async function getEventById(id: string) {
  return db.query.events.findFirst({
    where: (events, { eq }) => eq(events.id, id),
  })
}

export async function getEventsForPublic() {
  return db.select().from(events).orderBy(asc(events.date))
}

export async function getTodaysEvent() {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)

  return db.query.events.findFirst({
    where: (events, { and, gte, lt }) => and(gte(events.date, start), lt(events.date, end)),
    orderBy: (events, { asc }) => [asc(events.date)],
  })
}

export async function getUpcomingEvents(limit = 5) {
  return db
    .select()
    .from(events)
    .where(gte(events.date, new Date()))
    .orderBy(asc(events.date))
    .limit(limit)
}

export async function getAllEventsPaged({ page = 1, pageSize = 10 } = {}) {
  const offset = (page - 1) * pageSize
  const [items, totalResult] = await Promise.all([
    db.select().from(events).orderBy(asc(events.date)).limit(pageSize).offset(offset),
    db.select({ count: count() }).from(events),
  ])
  const total = totalResult[0]?.count ?? 0
  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}

export async function getAllOrdersWithDetails({ page = 1, pageSize = 10 } = {}) {
  const offset = (page - 1) * pageSize

  const [items, totalResult] = await Promise.all([
    db.query.orders.findMany({
      with: {
        batch: {
          with: { variant: { with: { product: true } } },
        },
      },
      orderBy: (orders, { desc }) => [desc(orders.createdAt)],
      limit: pageSize,
      offset,
    }),
    db.select({ count: count() }).from(orders),
  ])

  const total = totalResult[0]?.count ?? 0

  return {
    items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  }
}
