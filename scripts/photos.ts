// Site photos live OUTSIDE git (see .gitignore). Which photos the site uses
// is defined in lib/photo-selection.ts; this script handles exactly those.
//
//   pnpm photos:build    Resize the selected originals from public/images/
//                        into public/photos/, remove other files there, and
//                        write lib/photos.manifest.json
//   pnpm photos:upload   Mirror public/photos/ to the public Supabase Storage
//                        bucket "photos": upload the manifest's photos and
//                        delete anything else (needs SUPABASE_SERVICE_ROLE_KEY)
//
// The app reads only the manifest (committed) and NEXT_PUBLIC_PHOTOS_BASE_URL:
// '/photos' locally, the Supabase bucket URL in production.

import { config } from 'dotenv'
config({ path: '.env.local', quiet: true })

import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { ALL_SITE_PHOTOS } from '../lib/photo-selection'

const SOURCE_ROOT = 'public/images'
const OUTPUT_ROOT = 'public/photos'
const MANIFEST = 'lib/photos.manifest.json'
const MAX_EDGE = 2400 // px, longest side
const QUALITY = 80
const BUCKET = 'photos'
const CACHE_SECONDS = 60 * 60 * 24 * 7

type ManifestEntry = { path: string; width: number; height: number }

function listFiles(dir: string, prefix = ''): string[] {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d =>
    d.isDirectory()
      ? listFiles(path.join(dir, d.name), `${prefix}${d.name}/`)
      : [`${prefix}${d.name}`]
  )
}

async function build() {
  const wanted = [...ALL_SITE_PHOTOS].sort()
  const entries: ManifestEntry[] = []
  let resized = 0
  let inputBytes = 0
  let outputBytes = 0

  for (const relPath of wanted) {
    const input = path.join(SOURCE_ROOT, relPath)
    if (!fs.existsSync(input)) {
      throw new Error(`Original not found: ${input} (listed in lib/photo-selection.ts)`)
    }

    const output = path.join(OUTPUT_ROOT, relPath)
    fs.mkdirSync(path.dirname(output), { recursive: true })

    const upToDate =
      fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(input).mtimeMs

    if (!upToDate) {
      await sharp(input)
        .rotate() // apply EXIF orientation before metadata is stripped
        .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: QUALITY, mozjpeg: true })
        .toFile(output) // strips EXIF (incl. any GPS location) by default
      resized++
    }

    inputBytes += fs.statSync(input).size
    outputBytes += fs.statSync(output).size

    const { width, height } = await sharp(output).metadata()
    if (!width || !height) throw new Error(`Could not read dimensions of ${output}`)
    entries.push({ path: relPath, width, height })
  }

  // Remove resized photos that are no longer selected
  const wantedSet = new Set(wanted)
  const stale = listFiles(OUTPUT_ROOT).filter(f => !wantedSet.has(f))
  for (const f of stale) fs.rmSync(path.join(OUTPUT_ROOT, f))

  fs.writeFileSync(MANIFEST, JSON.stringify(entries, null, 2) + '\n')

  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`
  console.log(`✓ ${entries.length} photos (${resized} resized, ${entries.length - resized} up to date)`)
  console.log(`  ${mb(inputBytes)} originals → ${mb(outputBytes)} in ${OUTPUT_ROOT}/`)
  if (stale.length > 0) console.log(`  removed ${stale.length} unselected file(s) from ${OUTPUT_ROOT}/`)
  console.log(`  manifest: ${MANIFEST}`)
}

/** https://<ref>.supabase.co — from SUPABASE_URL, or derived from DATABASE_URL. */
function supabaseUrl(): string {
  if (process.env.SUPABASE_URL) return process.env.SUPABASE_URL.replace(/\/$/, '')
  const user = process.env.DATABASE_URL ? new URL(process.env.DATABASE_URL).username : ''
  const ref = user.startsWith('postgres.') ? user.slice('postgres.'.length) : ''
  if (!ref) throw new Error('Set SUPABASE_URL (https://<project-ref>.supabase.co) in .env.local')
  return `https://${ref}.supabase.co`
}

async function upload() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) {
    throw new Error(
      'Set SUPABASE_SERVICE_ROLE_KEY in .env.local (Supabase → Project Settings → API keys → secret / service_role). Never prefix it with NEXT_PUBLIC_.'
    )
  }

  const base = supabaseUrl()
  const headers = { apikey: key, Authorization: `Bearer ${key}` }
  const entries: ManifestEntry[] = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))

  // Create the public bucket (ignored if it already exists)
  const bucketRes = await fetch(`${base}/storage/v1/bucket`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: BUCKET, name: BUCKET, public: true }),
  })
  if (!bucketRes.ok) {
    const body = await bucketRes.text()
    if (!/already exists|Duplicate/i.test(body)) {
      throw new Error(`Could not create bucket "${BUCKET}": ${bucketRes.status} ${body}`)
    }
  }

  // 1. Upload every photo in the manifest
  let done = 0
  const queue = [...entries]
  const failures: string[] = []

  async function worker() {
    for (let entry = queue.shift(); entry; entry = queue.shift()) {
      const file = fs.readFileSync(path.join(OUTPUT_ROOT, entry.path))
      const res = await fetch(`${base}/storage/v1/object/${BUCKET}/${entry.path}`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'image/jpeg',
          'Cache-Control': `max-age=${CACHE_SECONDS}`,
          'x-upsert': 'true',
        },
        body: file,
      })
      if (!res.ok) failures.push(`${entry.path}: ${res.status} ${await res.text()}`)
      done++
      if (done % 20 === 0 || done === entries.length) console.log(`  uploaded ${done}/${entries.length}`)
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker))

  if (failures.length > 0) {
    // Never delete anything when the upload is incomplete
    console.error(`✗ ${failures.length} uploads failed:\n  ${failures.join('\n  ')}`)
    process.exit(1)
  }

  // 2. Delete objects in the bucket that are not in the manifest
  const wanted = new Set(entries.map(e => e.path))
  const remote = await listBucket(base, headers)
  const toDelete = remote.filter(p => !wanted.has(p))

  for (let i = 0; i < toDelete.length; i += 100) {
    const res = await fetch(`${base}/storage/v1/object/${BUCKET}`, {
      method: 'DELETE',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefixes: toDelete.slice(i, i + 100) }),
    })
    if (!res.ok) throw new Error(`Could not delete old photos: ${res.status} ${await res.text()}`)
  }

  console.log(`✓ Bucket "${BUCKET}" now holds exactly the ${entries.length} photos in the manifest`)
  if (toDelete.length > 0) console.log(`  deleted ${toDelete.length} photo(s) that are no longer used`)
  console.log(`  NEXT_PUBLIC_PHOTOS_BASE_URL for the production build (GitHub variable):`)
  console.log(`  ${base}/storage/v1/object/public/${BUCKET}`)
}

/** All object paths in the bucket, e.g. 'landing/hero2.jpg' */
async function listBucket(base: string, headers: Record<string, string>, prefix = ''): Promise<string[]> {
  const paths: string[] = []
  const limit = 1000

  for (let offset = 0; ; offset += limit) {
    const res = await fetch(`${base}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, limit, offset, sortBy: { column: 'name', order: 'asc' } }),
    })
    if (!res.ok) throw new Error(`Could not list bucket "${BUCKET}": ${res.status} ${await res.text()}`)

    const items: { name: string; id: string | null }[] = await res.json()
    for (const item of items) {
      const full = prefix ? `${prefix}/${item.name}` : item.name
      // Folders have no id; skip Supabase's placeholder files
      if (item.id === null) paths.push(...(await listBucket(base, headers, full)))
      else if (item.name !== '.emptyFolderPlaceholder') paths.push(full)
    }
    if (items.length < limit) break
  }

  return paths
}

const command = process.argv[2]
const run = command === 'build' ? build : command === 'upload' ? upload : null

if (!run) {
  console.error('Usage: tsx scripts/photos.ts <build|upload>')
  process.exit(1)
}

run().catch(err => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
