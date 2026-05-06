import { config } from 'dotenv'
config({ path: '.env.local' })
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { products, productVariants, batches, orders } from '../lib/db/schema'
import { eq, and } from 'drizzle-orm'

const client = postgres(process.env.DATABASE_URL!, { prepare: false })
const db = drizzle(client)

// ─── Catalog ────────────────────────────────────────────────────────────────

const catalog = [
  {
    name: 'Short Sleeve Jersey',
    slug: 'short-sleeve-jersey',
    description: 'The HCC signature short sleeve jersey, manufactured by Gobik.',
    variants: [
      { name: 'Grey/Black/White' },
      { name: 'White/Grey' },
    ],
  },
  {
    name: 'Bib Shorts',
    slug: 'bib-shorts',
    description: 'HCC bib shorts. Available for men and women.',
    variants: [{ name: 'Black' }],
  },
  {
    name: 'Bib Tights',
    slug: 'bib-tights',
    description: 'HCC bib tights for cold weather riding.',
    variants: [{ name: 'Black' }],
  },
  {
    name: 'Long Sleeve Jersey',
    slug: 'long-sleeve-jersey',
    description: 'HCC long sleeve jersey for cooler conditions.',
    variants: [{ name: 'Black' }],
  },
  {
    name: 'Windvest',
    slug: 'windvest',
    description: 'Lightweight HCC windvest.',
    variants: [{ name: 'Pink' }],
  },
]

// ─── Fake customers ──────────────────────────────────────────────────────────

const customers = [
  { name: 'Tom Janssen',         email: 'tom.janssen@gmail.com' },
  { name: 'Lena De Smedt',       email: 'lena.desmedt@gmail.com' },
  { name: 'Pieter Maes',         email: 'pieter.maes@outlook.com' },
  { name: 'Sophie Claes',        email: 'sophie.claes@gmail.com' },
  { name: 'Wouter Van den Berg', email: 'wouter.vandenberg@gmail.com' },
  { name: 'Emma Peeters',        email: 'emma.peeters@hotmail.com' },
  { name: 'Niels Hermans',       email: 'niels.hermans@gmail.com' },
  { name: 'Julie Willems',       email: 'julie.willems@outlook.com' },
  { name: 'Sander Dubois',       email: 'sander.dubois@gmail.com' },
  { name: 'Anna Verschooten',    email: 'anna.verschooten@gmail.com' },
  { name: 'Bram Desmet',         email: 'bram.desmet@hotmail.com' },
  { name: 'Laura Goossens',      email: 'laura.goossens@gmail.com' },
  { name: 'Kevin Martens',       email: 'kevin.martens@gmail.com' },
  { name: 'Hanne Leclercq',      email: 'hanne.leclercq@outlook.com' },
  { name: 'Daan Van Acker',      email: 'daan.vanacker@gmail.com' },
  { name: 'Eline Bogaert',       email: 'eline.bogaert@gmail.com' },
  { name: 'Ruben Coenen',        email: 'ruben.coenen@hotmail.com' },
  { name: 'Marie Stevens',       email: 'marie.stevens@gmail.com' },
  { name: 'Jonas Baert',         email: 'jonas.baert@gmail.com' },
  { name: 'Nathalie Vermeersch', email: 'nathalie.vermeersch@outlook.com' },
]

function daysFromNow(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000)
}

function daysAgo(days: number) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

// ─── Seed products & variants ────────────────────────────────────────────────

async function seedCatalog() {
  console.log('\nSeeding product catalog...')
  const variantIds: Record<string, Record<string, string>> = {}

  for (const item of catalog) {
    const existing = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, item.slug))
      .limit(1)

    let productId: string

    if (existing.length > 0) {
      productId = existing[0].id
      console.log(`  ↳ "${item.name}" already exists`)
    } else {
      const [product] = await db
        .insert(products)
        .values({ name: item.name, slug: item.slug, description: item.description })
        .returning({ id: products.id })
      productId = product.id
      console.log(`  + Created product: "${item.name}"`)
    }

    variantIds[item.slug] = {}

    for (const variant of item.variants) {
      const existingVariant = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(
          and(
            eq(productVariants.productId, productId),
            eq(productVariants.name, variant.name)
          )
        )
        .limit(1)

      if (existingVariant.length > 0) {
        variantIds[item.slug][variant.name] = existingVariant[0].id
        console.log(`    ↳ Variant "${variant.name}" already exists`)
      } else {
        const [v] = await db
          .insert(productVariants)
          .values({ productId, name: variant.name, imageUrls: [] })
          .returning({ id: productVariants.id })
        variantIds[item.slug][variant.name] = v.id
        console.log(`    + Created variant: "${variant.name}"`)
      }
    }
  }

  return variantIds
}

// ─── Seed batches ────────────────────────────────────────────────────────────

async function seedBatches(variantIds: Record<string, Record<string, string>>) {
  console.log('\nSeeding batches...')

  const batchDefs = [
    // Short Sleeve Jersey Grey/Black/White — 3 open sizes
    { slug: 'short-sleeve-jersey', variant: 'Grey/Black/White', size: 'M', price: 7900, deadline: daysFromNow(4), status: 'open' as const },
    { slug: 'short-sleeve-jersey', variant: 'Grey/Black/White', size: 'L', price: 7900, deadline: daysFromNow(4), status: 'open' as const },
    { slug: 'short-sleeve-jersey', variant: 'Grey/Black/White', size: 'XL', price: 7900, deadline: daysFromNow(4), status: 'open' as const },
    // Short Sleeve Jersey White/Grey — 2 open sizes
    { slug: 'short-sleeve-jersey', variant: 'White/Grey', size: 'M', price: 7900, deadline: daysFromNow(3), status: 'open' as const },
    { slug: 'short-sleeve-jersey', variant: 'White/Grey', size: 'L', price: 7900, deadline: daysFromNow(3), status: 'open' as const },
    // Bib Shorts — 2 open sizes
    { slug: 'bib-shorts', variant: 'Black', size: 'M', price: 11900, deadline: daysFromNow(5), status: 'open' as const },
    { slug: 'bib-shorts', variant: 'Black', size: 'L', price: 11900, deadline: daysFromNow(5), status: 'open' as const },
    // Windvest — 1 confirmed, 1 open
    { slug: 'windvest', variant: 'Pink', size: 'S', price: 6900, deadline: daysAgo(1), status: 'confirmed' as const },
    { slug: 'windvest', variant: 'Pink', size: 'M', price: 6900, deadline: daysFromNow(2), status: 'open' as const },
  ]

  const batchIds: string[] = []

  for (const def of batchDefs) {
    const variantId = variantIds[def.slug]?.[def.variant]
    if (!variantId) {
      console.log(`  ! Variant not found: ${def.slug} / ${def.variant}`)
      continue
    }

    const existing = await db
      .select({ id: batches.id })
      .from(batches)
      .where(and(eq(batches.variantId, variantId), eq(batches.size, def.size)))
      .limit(1)

    if (existing.length > 0) {
      batchIds.push(existing[0].id)
      console.log(`  ↳ Batch ${def.slug} ${def.variant} ${def.size} already exists`)
    } else {
      const [batch] = await db
        .insert(batches)
        .values({
          variantId,
          size: def.size,
          price: def.price,
          minQuantity: 5,
          deadline: def.deadline,
          status: def.status,
        })
        .returning({ id: batches.id })
      batchIds.push(batch.id)
      console.log(`  + Created batch: ${def.slug} ${def.variant} ${def.size} (${def.status})`)
    }
  }

  return batchIds
}

// ─── Seed orders ─────────────────────────────────────────────────────────────

async function seedOrders(batchIds: string[]) {
  console.log('\nSeeding orders...')

  // batchIds order matches batchDefs above:
  // [0] Jersey GBW M, [1] Jersey GBW L, [2] Jersey GBW XL,
  // [3] Jersey W/G M, [4] Jersey W/G L,
  // [5] Bib Shorts M, [6] Bib Shorts L,
  // [7] Windvest S (confirmed), [8] Windvest M

  const orderDefs = [
    // Jersey GBW M — 5 orders (at minimum)
    { batchIdx: 0, customerIdx: 0,  amount: 7900, status: 'authorized' as const },
    { batchIdx: 0, customerIdx: 1,  amount: 7900, status: 'authorized' as const },
    { batchIdx: 0, customerIdx: 2,  amount: 7900, status: 'authorized' as const },
    { batchIdx: 0, customerIdx: 3,  amount: 7900, status: 'authorized' as const },
    { batchIdx: 0, customerIdx: 4,  amount: 7900, status: 'authorized' as const },
    // Jersey GBW L — 3 orders
    { batchIdx: 1, customerIdx: 5,  amount: 7900, status: 'authorized' as const },
    { batchIdx: 1, customerIdx: 6,  amount: 7900, status: 'authorized' as const },
    { batchIdx: 1, customerIdx: 7,  amount: 7900, status: 'authorized' as const },
    // Bib Shorts M — 4 orders
    { batchIdx: 5, customerIdx: 8,  amount: 11900, status: 'authorized' as const },
    { batchIdx: 5, customerIdx: 9,  amount: 11900, status: 'authorized' as const },
    { batchIdx: 5, customerIdx: 10, amount: 11900, status: 'authorized' as const },
    { batchIdx: 5, customerIdx: 11, amount: 11900, status: 'authorized' as const },
    // Windvest S (confirmed batch) — 5 captured orders
    { batchIdx: 7, customerIdx: 12, amount: 6900, status: 'captured' as const },
    { batchIdx: 7, customerIdx: 13, amount: 6900, status: 'captured' as const },
    { batchIdx: 7, customerIdx: 14, amount: 6900, status: 'captured' as const },
    { batchIdx: 7, customerIdx: 15, amount: 6900, status: 'captured' as const },
    { batchIdx: 7, customerIdx: 16, amount: 6900, status: 'captured' as const },
    // Windvest M — 3 orders
    { batchIdx: 8, customerIdx: 17, amount: 6900, status: 'authorized' as const },
    { batchIdx: 8, customerIdx: 18, amount: 6900, status: 'authorized' as const },
    { batchIdx: 8, customerIdx: 19, amount: 6900, status: 'authorized' as const },
  ]

  let created = 0
  let skipped = 0

  for (let i = 0; i < orderDefs.length; i++) {
    const def = orderDefs[i]
    const batchId = batchIds[def.batchIdx]
    const customer = customers[def.customerIdx]

    if (!batchId) {
      console.log(`  ! Batch index ${def.batchIdx} not found — skipping order`)
      continue
    }

    // Use a deterministic fake Stripe PI ID for idempotency
    const stripePaymentIntentId = `pi_seed_demo_${String(i + 1).padStart(3, '0')}`

    const existing = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.stripePaymentIntentId, stripePaymentIntentId))
      .limit(1)

    if (existing.length > 0) {
      skipped++
      continue
    }

    await db.insert(orders).values({
      batchId,
      stripePaymentIntentId,
      customerName: customer.name,
      customerEmail: customer.email,
      amount: def.amount,
      status: def.status,
    })
    created++
    console.log(`  + Order: ${customer.name} → ${def.status} (€${def.amount / 100})`)
  }

  if (skipped > 0) console.log(`  ↳ ${skipped} orders already existed — skipped`)
  console.log(`  ✓ ${created} new orders created`)
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function seed() {
  console.log('=== HCC Shop seed ===')
  const variantIds = await seedCatalog()
  const batchIds = await seedBatches(variantIds)
  await seedOrders(batchIds)
  console.log('\n✓ Seed complete.')
  process.exit(0)
}

seed().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})
