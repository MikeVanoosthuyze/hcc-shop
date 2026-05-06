import { config } from 'dotenv'
config({ path: '.env.local' })
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { products, productVariants } from '../lib/db/schema'
import { eq } from 'drizzle-orm'

const client = postgres(process.env.DATABASE_URL!)
const db = drizzle(client)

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
    variants: [
      { name: 'Black' },
    ],
  },
  {
    name: 'Bib Tights',
    slug: 'bib-tights',
    description: 'HCC bib tights for cold weather riding.',
    variants: [
      { name: 'Black' },
    ],
  },
  {
    name: 'Long Sleeve Jersey',
    slug: 'long-sleeve-jersey',
    description: 'HCC long sleeve jersey for cooler conditions.',
    variants: [
      { name: 'Black' },
    ],
  },
  {
    name: 'Windvest',
    slug: 'windvest',
    description: 'Lightweight HCC windvest.',
    variants: [
      { name: 'Pink' },
    ],
  },
]

async function seed() {
  console.log('Seeding product catalog...')

  for (const item of catalog) {
    const existing = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, item.slug))
      .limit(1)

    let productId: string

    if (existing.length > 0) {
      productId = existing[0].id
      console.log(`  Product "${item.name}" already exists — skipping`)
    } else {
      const [product] = await db
        .insert(products)
        .values({
          name: item.name,
          slug: item.slug,
          description: item.description,
        })
        .returning({ id: products.id })

      productId = product.id
      console.log(`  Created product: "${item.name}"`)
    }

    for (const variant of item.variants) {
      const existingVariant = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.productId, productId))
        .limit(1)

      if (existingVariant.length > 0) {
        console.log(`    Variant "${variant.name}" already exists — skipping`)
      } else {
        await db.insert(productVariants).values({
          productId,
          name: variant.name,
          imageUrls: [],
        })
        console.log(`    Created variant: "${variant.name}"`)
      }
    }
  }

  console.log('Seed complete.')
  process.exit(0)
}

seed().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})
