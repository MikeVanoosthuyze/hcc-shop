import { config } from 'dotenv'
config({ path: '.env.local' })
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { products, productVariants, batches, orders, events } from '../lib/db/schema'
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

// ─── Seed events ─────────────────────────────────────────────────────────────

async function seedEvents() {
  console.log('\nSeeding events...')

  // 2026 season (dates from lookbook). Time set to 09:00 local.
  const eventDefs = [
    // Cyclo's — past (Feb–Apr 2026)
    { date: '2026-02-28T09:00:00', title: 'Kuurne-Brussel-Kuurne',         type: 'cyclo' as const, distances: '85km / 110km / 140km',   isTentative: false },
    { date: '2026-03-07T09:00:00', title: 'Ename Classic',                 type: 'cyclo' as const, distances: '90km / 120km / 150km',   isTentative: false },
    { date: '2026-03-14T09:00:00', title: 'Jempi Monseré Heuvelklassieker', type: 'cyclo' as const, distances: '105km / 135km / 155km',  isTentative: false },
    { date: '2026-03-15T09:00:00', title: 'Danilith Nokere Koers',         type: 'cyclo' as const, distances: '85km / 105km / 135km',   isTentative: false },
    { date: '2026-03-21T09:00:00', title: 'Dwars door Vlaanderen',         type: 'cyclo' as const, distances: '110km / 145km',          isTentative: false },
    { date: '2026-03-28T09:00:00', title: 'In Flanders Field',             type: 'cyclo' as const, distances: '150km / 225km',          isTentative: false },
    { date: '2026-03-29T09:00:00', title: 'E3 Saxo Classic',               type: 'cyclo' as const, distances: '70km / 110km / 150km',   isTentative: false },
    { date: '2026-04-04T09:00:00', title: 'We Ride Flanders',              type: 'cyclo' as const, distances: '229km',                  isTentative: true  },
    { date: '2026-04-11T09:00:00', title: 'Coureur Cafe',                  type: 'cyclo' as const, distances: '85km / 120km',           isTentative: true  },
    { date: '2026-04-25T09:00:00', title: 'Kwaremont Classic',             type: 'cyclo' as const, distances: '70km / 100km / 135km',   isTentative: false },
    { date: '2026-04-25T10:00:00', title: 'Luik-Bastenaken-Luik',          type: 'cyclo' as const, distances: '253km',                  isTentative: false },
    // Cyclo's — upcoming (May–Sep 2026)
    { date: '2026-05-02T09:00:00', title: 'Tour des Collines',             type: 'cyclo' as const, distances: '80km / 125km / 165km',   isTentative: false },
    { date: '2026-05-23T09:00:00', title: 'La Chouffe Classic',            type: 'cyclo' as const, distances: '100km / 125km / 175km',  isTentative: false },
    { date: '2026-06-07T09:00:00', title: 'Omer Classic',                  type: 'cyclo' as const, distances: '70km / 130km',           isTentative: false },
    { date: '2026-08-29T09:00:00', title: 'Mandel Classic',                type: 'cyclo' as const, distances: '95km / 115km / 140km',   isTentative: false },
    { date: '2026-09-12T09:00:00', title: 'Rodenbach Classic',             type: 'cyclo' as const, distances: '60km / 90km / 120km',    isTentative: false },
    { date: '2026-09-19T09:00:00', title: 'Cycle Flanders Fields',         type: 'cyclo' as const, distances: '90km / 180km',           isTentative: false },
    { date: '2026-09-26T09:00:00', title: 'Filou Classic',                 type: 'cyclo' as const, distances: '90km / 125km',           isTentative: false },

    // Extra cyclo's — additional rides through the season
    { date: '2026-05-09T09:00:00', title: 'Leie Classic',                  type: 'cyclo' as const, distances: '70km / 100km',           isTentative: false },
    { date: '2026-05-17T09:00:00', title: 'Damme Polders Lus',             type: 'cyclo' as const, distances: '60km / 95km',            isTentative: false },
    { date: '2026-05-30T09:00:00', title: 'Westhoek Classic',              type: 'cyclo' as const, distances: '75km / 110km',           isTentative: false },
    { date: '2026-06-21T09:00:00', title: 'Ardennen Klimklassieker',       type: 'cyclo' as const, distances: '120km / 165km',          isTentative: false },
    { date: '2026-07-04T09:00:00', title: 'Pajottenland Loop',             type: 'cyclo' as const, distances: '80km / 130km',           isTentative: true  },
    { date: '2026-08-15T09:00:00', title: 'Hoge Venen Classic',            type: 'cyclo' as const, distances: '110km / 175km',          isTentative: true  },
    { date: '2026-10-03T09:00:00', title: 'Vlaamse Najaarsklassieker',     type: 'cyclo' as const, distances: '90km / 125km',           isTentative: false },

    // Races — bike racing the group rides or follows
    { date: '2026-04-18T13:00:00', title: 'Brabantse Pijl',                type: 'race'  as const, distances: '205km',                  isTentative: false },
    { date: '2026-05-31T13:00:00', title: 'Brussels Cycling Classic',      type: 'race'  as const, distances: '200km',                  isTentative: false },
    { date: '2026-06-13T09:00:00', title: 'Antwerp Port Epic',             type: 'race'  as const, distances: '160km',                  isTentative: false },
    { date: '2026-08-01T13:00:00', title: 'Heistse Pijl',                  type: 'race'  as const, distances: '195km',                  isTentative: false },
    { date: '2026-08-22T13:00:00', title: 'Druivenkoers Overijse',         type: 'race'  as const, distances: '195km',                  isTentative: false },
    { date: '2026-09-05T13:00:00', title: 'GP de Wallonie',                type: 'race'  as const, distances: '210km',                  isTentative: false },
    { date: '2026-10-04T13:00:00', title: 'Binche-Chimay-Binche',          type: 'race'  as const, distances: '202km',                  isTentative: false },

    // Runs — running events scattered through the year
    { date: '2026-05-24T10:00:00', title: '20 km door Brussel',            type: 'run'   as const, distances: '20km',                   isTentative: false },
    { date: '2026-06-07T09:30:00', title: 'Dwars door Brugge',             type: 'run'   as const, distances: '10 mijl',                isTentative: false },
    { date: '2026-06-28T09:00:00', title: 'Stadsloop Gent',                type: 'run'   as const, distances: '5km / 10km',             isTentative: false },
    { date: '2026-07-12T10:00:00', title: 'Antwerp 10 Miles',              type: 'run'   as const, distances: '10 mijl / halve marathon', isTentative: false },
    { date: '2026-09-13T10:00:00', title: 'Halve marathon Kortrijk',       type: 'run'   as const, distances: '21,1km',                 isTentative: false },
    { date: '2026-10-25T09:00:00', title: 'Brugge Marathon',               type: 'run'   as const, distances: '42,2km',                 isTentative: false },
    { date: '2026-11-08T09:30:00', title: 'Kuurne Loopt',                  type: 'run'   as const, distances: '7km / 15km',             isTentative: false },
  ]

  let created = 0
  let skipped = 0

  for (const def of eventDefs) {
    const existing = await db
      .select({ id: events.id })
      .from(events)
      .where(and(eq(events.title, def.title), eq(events.date, new Date(def.date))))
      .limit(1)

    if (existing.length > 0) {
      skipped++
      continue
    }

    await db.insert(events).values({
      title: def.title,
      date: new Date(def.date),
      type: def.type,
      distances: def.distances,
      isTentative: def.isTentative,
    })
    created++
    console.log(`  + ${def.date.slice(0, 10)}  ${def.title}`)
  }

  if (skipped > 0) console.log(`  ↳ ${skipped} events already existed — skipped`)
  console.log(`  ✓ ${created} new events created`)
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function seed() {
  console.log('=== HCC Shop seed ===')
  const variantIds = await seedCatalog()
  const batchIds = await seedBatches(variantIds)
  await seedOrders(batchIds)
  await seedEvents()
  console.log('\n✓ Seed complete.')
  process.exit(0)
}

seed().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})
