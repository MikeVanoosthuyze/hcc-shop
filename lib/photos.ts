// Site photos are not in git. `pnpm photos:build` (scripts/photos.ts) resizes
// the originals into public/photos and writes the manifest imported below;
// `pnpm photos:upload` puts the same files in Supabase Storage for production.
// Reading a manifest instead of the filesystem keeps photos out of the server
// bundle (and works on Vercel, where public/ is not on the function's disk).
import manifest from './photos.manifest.json'

// Photos that already have a "role" elsewhere on the site — exclude from the moments pool
const RESERVED_FILES = new Set([
  'hero.jpg',
  'about.jpg',
  'meeting-point.jpg',
  'closing.jpg',
])

export type Photo = {
  src: string
  filename: string
  width: number
  height: number
}

// '/photos' locally; the Supabase bucket URL in production
const PHOTOS_BASE_URL = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? '/photos').replace(/\/$/, '')

/** URL of a site photo by its manifest path, e.g. photoUrl('landing/hero2.jpg') */
export function photoUrl(path: string): string {
  return `${PHOTOS_BASE_URL}/${path}`
}

// The manifest is sorted by filename, so the selection stays stable
const momentsPool: Photo[] = manifest
  .map(entry => ({
    src: photoUrl(entry.path),
    filename: entry.path.slice(entry.path.lastIndexOf('/') + 1),
    width: entry.width,
    height: entry.height,
  }))
  .filter(photo => !RESERVED_FILES.has(photo.filename))

export function getAllPhotos(): Photo[] {
  return momentsPool
}
