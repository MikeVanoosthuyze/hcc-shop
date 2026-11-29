// FAKE demo data for a local/test database: open batches with fake orders.
//
// Never run this against the production database. The fake orders reference
// PaymentIntents that do not exist in Stripe (pi_seed_demo_*): customers would
// see fake progress ("3 of 5"), and the hourly batch job would keep failing on
// them. Requires ALLOW_DEMO_SEED=yes and the catalog (pnpm db:seed) first.
import { config } from 'dotenv'
config({ path: '.env.local', quiet: true })
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { and, eq } from 'drizzle-orm'
import { products, productVariants, batches, orders } from '../lib/db/schema'

if (process.env.ALLOW_DEMO_SEED !== 'yes') {
  console.error(
    'Refusing to seed demo data. This creates FAKE orders; only use it on a separate test database:\n' +
      '  ALLOW_DEMO_SEED=yes pnpm db:seed:demo'
  )
  process.exit(1)
}

const DAY = 24 * 60 * 60 * 1000
const inDays = (n: number) => new Date(Date.now() + n * DAY)

// [product slug, variant, size, price in cents, deadline in days, number of fake orders]
const DEMO_BATCHES: [string, string, string, number, number, number][] = [
  ['short-sleeve-jersey', 'Grey', 'M', 5100, 4, 3],
  ['short-sleeve-jersey', 'White', 'L', 5100, 4, 4],
  ['afong-aero-jersey', 'Burgundy', 'M', 7000, 5, 2],
  ['afong-bib-shorts', 'Clay', 'S', 10000, 5, 1],
]

const NAMES = ['Demo Rider A', 'Demo Rider B', 'Demo Rider C', 'Demo Rider D', 'Demo Rider E']

async function seedDemo() {
  const client = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 })
  const db = drizzle(client)
  let n = 0

  try {
    for (const [slug, variantName, size, price, days, orderCount] of DEMO_BATCHES) {
      const [variant] = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .innerJoin(products, eq(products.id, productVariants.productId))
        .where(and(eq(products.slug, slug), eq(productVariants.name, variantName)))
        .limit(1)
      if (!variant) throw new Error(`Variant not found: ${slug} / ${variantName} — run pnpm db:seed first`)

      const [batch] = await db
        .insert(batches)
        .values({ variantId: variant.id, size, price, minQuantity: 5, deadline: inDays(days), status: 'open' })
        .returning({ id: batches.id })

      for (let i = 0; i < orderCount; i++) {
        n++
        await db.insert(orders).values({
          batchId: batch.id,
          customerName: NAMES[i % NAMES.length],
          customerEmail: `demo${n}@example.com`,
          amount: price,
          stripePaymentIntentId: `pi_seed_demo_${String(n).padStart(3, '0')}_${Date.now()}`,
          status: 'authorized',
        })
      }
      console.log(`  + demo batch ${slug} ${variantName} ${size} with ${orderCount} fake order(s)`)
    }
    console.log('✓ Demo data created.')
  } finally {
    await client.end({ timeout: 5 })
  }
}

seedDemo().catch(err => {
  console.error('Demo seed failed:', err)
  process.exit(1)
})
