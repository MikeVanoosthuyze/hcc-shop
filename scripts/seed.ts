// The real HCC product catalog. Safe to run against production and to run
// repeatedly: it creates missing products/variants and updates names,
// descriptions, collections and order. It never deletes anything.
//
// defaultSellingPrice (euro-cents) is what HCC must receive per item, before
// Stripe fees. It only pre-fills Admin → Batches → New, where the selling
// price can still be changed per batch; the shop price with the Stripe fee
// on top is calculated from it (lib/pricing.ts).
// Product images are managed separately (variant.image_urls, Supabase Storage
// bucket "products").
//
// Demo data (fake batches and orders) lives in scripts/seed-demo.ts.
import { config } from 'dotenv'
config({ path: '.env.local', quiet: true })
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { and, eq } from 'drizzle-orm'
import { products, productVariants } from '../lib/db/schema'
import type { CollectionId } from '../lib/collections'

type CatalogVariant = { name: string; renamedFrom?: string }
type CatalogProduct = {
  slug: string
  name: string
  description: string
  collection: CollectionId
  sortOrder: number
  defaultSellingPrice: number
  variants: CatalogVariant[]
}

const BAIEF = 'Prices include a surcharge in support of Baief vzw.'

const CATALOG: CatalogProduct[] = [
  // ─── AFONG — HCC Racing Department (2027) ─────────────────────────────────
  {
    slug: 'afong-aero-jersey', name: 'AFONG Aero Jersey', collection: 'afong', sortOrder: 10,
    defaultSellingPrice: 7000, // €70
    description: `The HCC Racing Department race jersey (Gobik Aero CX SCA). ${BAIEF}`,
    variants: [{ name: 'Burgundy' }],
  },
  {
    slug: 'afong-running-tee', name: 'AFONG Running Tee', collection: 'afong', sortOrder: 20,
    defaultSellingPrice: 4000, // €40
    description: `The HCC Racing Department running tee. ${BAIEF}`,
    variants: [{ name: 'Burgundy' }],
  },
  {
    slug: 'afong-windvest', name: 'AFONG Windvest', collection: 'afong', sortOrder: 30,
    defaultSellingPrice: 7000, // €70
    description: `The HCC Racing Department windvest. ${BAIEF}`,
    variants: [{ name: 'Black' }],
  },
  {
    slug: 'afong-bib-shorts', name: 'AFONG Bib Shorts', collection: 'afong', sortOrder: 40,
    defaultSellingPrice: 10000, // €100
    description: `HCC Racing Department bib shorts. ${BAIEF}`,
    variants: [{ name: 'Black' }, { name: 'White' }, { name: 'Clay' }],
  },

  // ─── OG collection ────────────────────────────────────────────────────────
  {
    slug: 'short-sleeve-jersey', name: 'Short Sleeve Jersey', collection: 'og', sortOrder: 10,
    defaultSellingPrice: 5100, // €51
    description: 'The original HCC short sleeve jersey (Gobik CX Pro).',
    variants: [
      { name: 'Grey', renamedFrom: 'Grey/Black/White' },
      { name: 'White', renamedFrom: 'White/Grey' },
    ],
  },
  {
    slug: 'long-sleeve-jersey', name: 'Long Sleeve Jersey', collection: 'og', sortOrder: 20,
    defaultSellingPrice: 7600, // €76
    description: 'The HCC long sleeve jersey for cooler days.',
    variants: [{ name: 'Black' }],
  },
  {
    slug: 'windvest', name: 'Windvest', collection: 'og', sortOrder: 30,
    defaultSellingPrice: 5300, // €53
    description: 'The lightweight HCC windvest.',
    variants: [{ name: 'Pink' }],
  },
  {
    slug: 'technical-tee', name: 'Technical Tee', collection: 'og', sortOrder: 40,
    defaultSellingPrice: 3200, // €32
    description: 'The HCC technical tee.',
    variants: [{ name: 'Black' }],
  },
  {
    slug: 'bib-shorts', name: 'Bib Shorts', collection: 'og', sortOrder: 50,
    defaultSellingPrice: 8400, // €84
    description: 'The HCC bib shorts.',
    variants: [{ name: 'Black' }],
  },
  {
    slug: 'bib-tights', name: 'Bib Tights', collection: 'og', sortOrder: 60,
    defaultSellingPrice: 8400, // €84
    description: 'The HCC bib tights for cold weather riding.',
    variants: [{ name: 'Black' }],
  },
]

async function seedCatalog() {
  const client = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 })
  const db = drizzle(client)

  try {
    console.log('=== HCC catalog ===')
    for (const item of CATALOG) {
      const fields = {
        name: item.name,
        description: item.description,
        collection: item.collection,
        sortOrder: item.sortOrder,
        defaultSellingPrice: item.defaultSellingPrice,
      }
      const [existing] = await db.select({ id: products.id }).from(products).where(eq(products.slug, item.slug)).limit(1)

      let productId: string
      if (existing) {
        productId = existing.id
        await db.update(products).set(fields).where(eq(products.id, productId))
        console.log(`  ↻ ${item.collection.padEnd(5)} ${item.name}`)
      } else {
        const [created] = await db.insert(products).values({ slug: item.slug, ...fields }).returning({ id: products.id })
        productId = created.id
        console.log(`  + ${item.collection.padEnd(5)} ${item.name}`)
      }

      for (const variant of item.variants) {
        const findVariant = async (name: string) =>
          (await db.select({ id: productVariants.id }).from(productVariants)
            .where(and(eq(productVariants.productId, productId), eq(productVariants.name, name))).limit(1))[0]

        if (await findVariant(variant.name)) continue

        const legacy = variant.renamedFrom ? await findVariant(variant.renamedFrom) : undefined
        if (legacy) {
          await db.update(productVariants).set({ name: variant.name }).where(eq(productVariants.id, legacy.id))
          console.log(`      ↻ variant "${variant.renamedFrom}" → "${variant.name}"`)
        } else {
          await db.insert(productVariants).values({ productId, name: variant.name, imageUrls: [] })
          console.log(`      + variant "${variant.name}"`)
        }
      }
    }
    console.log('✓ Catalog up to date.')
  } finally {
    await client.end({ timeout: 5 })
  }
}

seedCatalog().catch(err => {
  console.error('Seed failed:', err)
  process.exit(1)
})
