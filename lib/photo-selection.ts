// The photos the site shows — the single source of truth.
//
// Paths are relative to public/images (the originals, not in git).
// `pnpm photos:build` and `pnpm photos:upload` process ONLY these photos and
// remove everything else from public/photos and from the Supabase bucket.
// To change a photo: edit this file, then run both commands and commit the
// updated lib/photos.manifest.json.

/** Fixed photos with a role on a page */
export const SITE_PHOTOS = {
  landingHero: 'landing/hero2.jpg',
  landingAbout: 'landing/about.jpg',
  landingMeetingPoint: 'landing/meeting-point.jpg',
  landingClosing: 'landing/closing.jpg',
  calendarHero: 'calendar/hero.jpg',
} as const

/** Photo strip on the landing page, in display order */
export const MARQUEE_PHOTOS = [
  'landing/hero1.jpg',
  'landing/P1060814_DxO_3.jpg',
  'landing/P1060868_DxO_3.jpg',
  'landing/P1092435_DxO_3.jpg',
  'landing/P1092453_DxO_3.jpg',
  'landing/P1092475_DxO_3.jpg',
  'landing/P1092516_DxO_3.jpg',
  'landing/P1092561_DxO_3.jpg',
  'landing/P1092601_DxO_4.jpg',
  'landing/P1092623_DxO_3.jpg',
  'landing/P1102659_DxO_4.jpg',
  'landing/P1102704_DxO_3.jpg',
  'landing/P1102767_DxO_3.jpg',
  'calendar/P1102799_DxO_3.jpg',
] as const

/** Every photo the site uses, without duplicates */
export const ALL_SITE_PHOTOS: string[] = [
  ...new Set<string>([...Object.values(SITE_PHOTOS), ...MARQUEE_PHOTOS]),
]
