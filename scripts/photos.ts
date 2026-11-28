// Site photos live OUTSIDE git (see .gitignore). This script turns the
// original exports into web-sized copies and uploads them.
//
//   pnpm photos:build    Resize public/images/{landing,calendar}/*.jpg into
//                        public/photos/ and write lib/photos.manifest.json
//   pnpm photos:upload   Upload public/photos/ to the public Supabase Storage
//                        bucket "photos" (needs SUPABASE_SERVICE_ROLE_KEY)
//
// The app reads only the manifest (committed) and NEXT_PUBLIC_PHOTOS_BASE_URL:
// '/photos' locally, the Supabase bucket URL in production.

import { config } from 'dotenv'
config({ path: '.env.local' })

import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const SOURCE_ROOT = 'public/images'
const OUTPUT_ROOT = 'public/photos'
const MANIFEST = 'lib/photos.manifest.json'
const DIRS = ['landing', 'calendar'] // order matters: first one wins on duplicate filenames
const MAX_EDGE = 2400 // px, longest side
const QUALITY = 80
const BUCKET = 'photos'
const CACHE_SECONDS = 60 * 60 * 24 * 7

type ManifestEntry = { path: string; width: number; height: number }

async function build() {
  const entries: ManifestEntry[] = []
  const seen = new Set<string>()
  let resized = 0
  let skipped = 0
  let inputBytes = 0
  let outputBytes = 0

  for (const dir of DIRS) {
    const sourceDir = path.join(SOURCE_ROOT, dir)
    if (!fs.existsSync(sourceDir)) continue

    const files = fs
      .readdirSync(sourceDir)
      .filter(f => /\.jpe?g$/i.test(f))
      .filter(f => !f.includes(' (1)')) // "copy" duplicates from exports
      .sort((a, b) => a.localeCompare(b))

    for (const file of files) {
      if (seen.has(file)) {
        console.log(`  ↳ ${dir}/${file}: same filename already used — skipped`)
        continue
      }
      seen.add(file)

      const input = path.join(sourceDir, file)
      const relPath = `${dir}/${file.replace(/\.jpeg$/i, '.jpg')}`
      const output = path.join(OUTPUT_ROOT, relPath)
      fs.mkdirSync(path.dirname(output), { recursive: true })

      const upToDate =
        fs.existsSync(output) && fs.statSync(output).mtimeMs >= fs.statSync(input).mtimeMs

      if (upToDate) {
        skipped++
      } else {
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
  }

  entries.sort((a, b) => path.basename(a.path).localeCompare(path.basename(b.path)))
  fs.writeFileSync(MANIFEST, JSON.stringify(entries, null, 2) + '\n')

  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} MB`
  console.log(`✓ ${entries.length} photos (${resized} resized, ${skipped} up to date)`)
  console.log(`  ${mb(inputBytes)} originals → ${mb(outputBytes)} in ${OUTPUT_ROOT}/`)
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
      if (done % 20 === 0 || done === entries.length) console.log(`  ${done}/${entries.length}`)
    }
  }

  await Promise.all(Array.from({ length: 4 }, worker))

  if (failures.length > 0) {
    console.error(`✗ ${failures.length} uploads failed:\n  ${failures.join('\n  ')}`)
    process.exit(1)
  }

  console.log(`✓ Uploaded ${entries.length} photos to bucket "${BUCKET}"`)
  console.log(`  Set this in .env.local and in Vercel (all environments):`)
  console.log(`  NEXT_PUBLIC_PHOTOS_BASE_URL=${base}/storage/v1/object/public/${BUCKET}`)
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
