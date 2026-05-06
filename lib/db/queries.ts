import { count, sum, inArray, eq, and, lt, desc } from 'drizzle-orm'
import { db } from './index'
import { products, productVariants, batches, orders } from './schema'
import type { Batch, OrderStatus } from './schema'

export async function getProducts() {
  const productsWithVariants = await db.query.products.findMany({
    with: {
      variants: {
        with: {
          batches: {
            where: (batches, { ne }) => ne(batches.status, 'failed'),
            orderBy: (batches, { asc }) => [asc(batches.size)],
          },
        },
      },
    },
    orderBy: (products, { asc }) => [asc(products.name)],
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
            orderBy: (batches, { asc }) => [asc(batches.size)],
          },
        },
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

export async function getAllBatchesWithCounts() {
  const allBatches = await db.query.batches.findMany({
    with: {
      variant: {
        with: { product: true },
      },
    },
    orderBy: (batches, { desc }) => [desc(batches.createdAt)],
  })

  const batchIds = allBatches.map(b => b.id)
  const counts = await getOrderCountsForBatches(batchIds)

  return allBatches.map(batch => ({
    ...batch,
    orderCount: counts[batch.id] ?? 0,
  }))
}

export async function getProductsWithVariants() {
  return db.query.products.findMany({
    with: { variants: true },
    orderBy: (products, { asc }) => [asc(products.name)],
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

  const capturedTotal = await db
    .select({ total: sum(orders.amount) })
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

export async function getAllOrdersWithDetails() {
  return db.query.orders.findMany({
    with: {
      batch: {
        with: {
          variant: {
            with: { product: true },
          },
        },
      },
    },
    orderBy: (orders, { desc }) => [desc(orders.createdAt)],
  })
}
