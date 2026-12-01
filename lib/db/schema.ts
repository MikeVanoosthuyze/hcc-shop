import { pgTable, pgEnum, uuid, text, integer, timestamp, boolean } from 'drizzle-orm/pg-core'

export const batchStatusEnum = pgEnum('batch_status', ['open', 'confirmed', 'failed'])

export const orderStatusEnum = pgEnum('order_status', [
  'authorized',
  'captured',
  'cancelled',
  'failed',
])

export const products = pgTable('products', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  // Which collection block the product appears in (see lib/collections.ts)
  collection: text('collection').notNull().default('og'),
  // Order within the collection (lower first)
  sortOrder: integer('sort_order').notNull().default(0),
  // Default selling price in euro-cents: what HCC must receive per item.
  // Pre-fills the admin "new batch" form; what counts is the batch's own.
  defaultSellingPrice: integer('default_price'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const productVariants = pgTable('product_variants', {
  id: uuid('id').primaryKey().defaultRandom(),
  productId: uuid('product_id')
    .notNull()
    .references(() => products.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  imageUrls: text('image_urls').array().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const batches = pgTable('batches', {
  id: uuid('id').primaryKey().defaultRandom(),
  variantId: uuid('variant_id')
    .notNull()
    .references(() => productVariants.id, { onDelete: 'cascade' }),
  size: text('size').notNull(),
  // What the customer pays up front (euro-cents): sellingPrice plus the
  // Stripe fee of the most expensive card (lib/pricing.ts)
  price: integer('price').notNull(),
  // What HCC must receive per item. After capture, whatever is left above
  // this and the actual Stripe fee is refunded. Null on batches created
  // before fee refunds existed: those are never refunded.
  sellingPrice: integer('selling_price'),
  minQuantity: integer('min_quantity').notNull().default(5),
  deadline: timestamp('deadline', { withTimezone: true }).notNull(),
  status: batchStatusEnum('status').notNull().default('open'),
  // When HCC was e-mailed that the batch is confirmed (lib/domain/notifications.ts)
  notifiedAt: timestamp('notified_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const eventTypeEnum = pgEnum('event_type', ['cyclo', 'race', 'run', 'triathlon'])

export const events = pgTable('events', {
  id: uuid('id').primaryKey().defaultRandom(),
  title: text('title').notNull(),
  date: timestamp('date', { withTimezone: true }).notNull(),
  type: eventTypeEnum('type').notNull().default('cyclo'),
  distances: text('distances'),
  description: text('description'),
  isTentative: boolean('is_tentative').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export const orders = pgTable('orders', {
  id: uuid('id').primaryKey().defaultRandom(),
  batchId: uuid('batch_id')
    .notNull()
    .references(() => batches.id),
  customerName: text('customer_name').notNull(),
  customerEmail: text('customer_email').notNull(),
  amount: integer('amount').notNull(),
  // Set after capture: the fee Stripe actually charged, and the surplus
  // refunded to the customer (0 = nothing to refund). Null = not done yet.
  stripeFee: integer('stripe_fee'),
  feeRefund: integer('fee_refund'),
  stripePaymentIntentId: text('stripe_payment_intent_id').notNull().unique(),
  status: orderStatusEnum('status').notNull().default('authorized'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
})

export type Product = typeof products.$inferSelect
export type NewProduct = typeof products.$inferInsert

export type ProductVariant = typeof productVariants.$inferSelect
export type NewProductVariant = typeof productVariants.$inferInsert

export type Batch = typeof batches.$inferSelect
export type NewBatch = typeof batches.$inferInsert
export type BatchStatus = typeof batchStatusEnum.enumValues[number]

export type Order = typeof orders.$inferSelect
export type NewOrder = typeof orders.$inferInsert
export type OrderStatus = typeof orderStatusEnum.enumValues[number]

export type Event = typeof events.$inferSelect
export type NewEvent = typeof events.$inferInsert
export type EventType = typeof eventTypeEnum.enumValues[number]

export const schema = {
  products,
  productVariants,
  batches,
  orders,
  events,
  batchStatusEnum,
  orderStatusEnum,
  eventTypeEnum,
}

// In display order. 'One size' is for items without sizes (decals, accessories).
export const ONE_SIZE = 'One size'

export const ALLOWED_SIZES = [
  '3XS', '2XS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', ONE_SIZE,
] as const

export type Size = typeof ALLOWED_SIZES[number]

/** Sorts sizes in display order (XS before S before M ...); unknown sizes last. */
export function compareSizes(a: string, b: string): number {
  const rank = (s: string) => {
    const i = (ALLOWED_SIZES as readonly string[]).indexOf(s)
    return i === -1 ? ALLOWED_SIZES.length : i
  }
  return rank(a) - rank(b)
}

import { relations } from 'drizzle-orm'

export const productsRelations = relations(products, ({ many }) => ({
  variants: many(productVariants),
}))

export const productVariantsRelations = relations(productVariants, ({ one, many }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
  batches: many(batches),
}))

export const batchesRelations = relations(batches, ({ one, many }) => ({
  variant: one(productVariants, { fields: [batches.variantId], references: [productVariants.id] }),
  orders: many(orders),
}))

export const ordersRelations = relations(orders, ({ one }) => ({
  batch: one(batches, { fields: [orders.batchId], references: [batches.id] }),
}))
