// Site photos are not in git. Which photos the site uses is defined in
// lib/photo-selection.ts; `pnpm photos:build` (scripts/photos.ts) resizes
// those into public/photos and writes the manifest imported below, and
// `pnpm photos:upload` mirrors them to Supabase Storage for production.
// Reading a manifest instead of the filesystem keeps photos out of the server
// bundle (and works on Vercel, where public/ is not on the function's disk).
import manifest from './photos.manifest.json'
import { MARQUEE_PHOTOS } from './photo-selection'

export { SITE_PHOTOS } from './photo-selection'

export type Photo = {
  src: string
  filename: string
  width: number
  height: number
}

// '/photos' locally; the Supabase bucket URL in production
const PHOTOS_BASE_URL = (process.env.NEXT_PUBLIC_PHOTOS_BASE_URL ?? '/photos').replace(/\/$/, '')

const byPath = new Map(manifest.map(entry => [entry.path, entry]))

/** URL of a site photo, e.g. photoUrl(SITE_PHOTOS.landingHero) */
export function photoUrl(path: string): string {
  return `${PHOTOS_BASE_URL}/${path}`
}

/** The landing page photo strip, in display order */
export function getMarqueePhotos(): Photo[] {
  return MARQUEE_PHOTOS.map(path => {
    const entry = byPath.get(path)
    if (!entry) {
      throw new Error(`Photo ${path} is not in lib/photos.manifest.json — run \`pnpm photos:build\``)
    }
    return {
      src: photoUrl(path),
      filename: path.slice(path.lastIndexOf('/') + 1),
      width: entry.width,
      height: entry.height,
    }
  })
}
