// Uploads product images and links them to their variant.
//
//   product-images/<product-slug>/<variant>.jpg   (not in git)
//   e.g. product-images/afong-bib-shorts/clay.jpg  -> variant "Clay"
//
//   pnpm products:images
//
// Images go to the public Supabase Storage bucket "products" (separate from
// the site photos bucket, which `pnpm photos:upload` mirrors and prunes).
// The stored URL carries a content hash (?v=...), so a replaced image gets a
// new URL and is never served stale from a cache.
// Needs SUPABASE_SERVICE_ROLE_KEY and DATABASE_URL in .env.local.
import { config } from 'dotenv'
config({ path: '.env.local', quiet: true })

import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import postgres from 'postgres'

const SOURCE = 'product-images'
const BUCKET = 'products'
const CACHE_SECONDS = 60 * 60 * 24 * 365 // URLs change when content changes

function supabaseUrl(): string {
  if (process.env.SUPABASE_URL) return process.env.SUPABASE_URL.replace(/\/$/, '')
  const user = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).username : ''
  const ref = user.startsWith('postgres.') ? user.slice('postgres.'.length) : ''
  if (!ref) throw new Error('Set SUPABASE_URL (https://<project-ref>.supabase.co) in .env.local')
  return `https://${ref}.supabase.co`
}

// "Grey" -> "grey", "Light Blue" -> "light-blue"
const toFileName = (variantName: string) => variantName.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-')

async function main() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('Set SUPABASE_SERVICE_ROLE_KEY in .env.local (never with NEXT_PUBLIC_)')
  if (!fs.existsSync(SOURCE)) throw new Error(`Folder ${SOURCE}/ not found`)

  const base = supabaseUrl()
  const headers = { apikey: key, Authorization: `Bearer ${key}` }

  const bucketRes = await fetch(`${base}/storage/v1/bucket`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  })
  if (!bucketRes.ok && !/already exists|Duplicate/i.test(await bucketRes.text())) {
    throw new Error(`Could not create bucket "${BUCKET}": ${bucketRes.status}`)
  }

  const sql = postgres(process.env.DATABASE_URL!, { prepare: false, max: 1 })
  let linked = 0
  const problems: string[] = []

  try {
    const variants = await sql<{ id: string; slug: string; name: string }[]>`
      select v.id, p.slug, v.name from product_variants v join products p on p.id = v.product_id`

    for (const slug of fs.readdirSync(SOURCE)) {
      const dir = path.join(SOURCE, slug)
      if (!fs.statSync(dir).isDirectory()) continue

      for (const file of fs.readdirSync(dir).filter(f => /\.(jpe?g|png|webp)$/i.test(f))) {
        const stem = file.replace(/\.[^.]+$/, '')
        const variant = variants.find(v => v.slug === slug && toFileName(v.name) === stem)
        if (!variant) {
          problems.push(`${slug}/${file}: no variant "${stem}" for product "${slug}"`)
          continue
        }

        const body = fs.readFileSync(path.join(dir, file))
        const ext = path.extname(file).toLowerCase()
        const contentType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg'
        const objectPath = `${slug}/${stem}${ext}`

        const res = await fetch(`${base}/storage/v1/object/${BUCKET}/${objectPath}`, {
          method: 'POST',
          headers: { ...headers, 'Content-Type': contentType, 'Cache-Control': `max-age=${CACHE_SECONDS}`, 'x-upsert': 'true' },
          body,
        })
        if (!res.ok) {
          problems.push(`${objectPath}: upload failed (${res.status} ${await res.text()})`)
          continue
        }

        const version = createHash('sha256').update(body).digest('hex').slice(0, 10)
        const url = `${base}/storage/v1/object/public/${BUCKET}/${objectPath}?v=${version}`
        await sql`update product_variants set image_urls = ${[url]} where id = ${variant.id}`
        console.log(`  ✓ ${slug} / ${variant.name}`)
        linked++
      }
    }
  } finally {
    await sql.end({ timeout: 5 })
  }

  console.log(`✓ ${linked} image(s) uploaded and linked`)
  if (problems.length > 0) {
    console.error(`✗ ${problems.length} problem(s):\n  ${problems.join('\n  ')}`)
    process.exit(1)
  }
}

main().catch(err => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
