const required = [
  'DATABASE_URL',
  'STRIPE_SECRET_KEY',
  'NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'CRON_SECRET',
  'ADMIN_PASSWORD',
] as const

for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`Missing required environment variable: ${key}`)
  }
}

// Site photos are not in git, so a Vercel deployment has no /photos folder:
// it must point at the Supabase bucket (see scripts/photos.ts).
if (process.env.VERCEL && !process.env.NEXT_PUBLIC_PHOTOS_BASE_URL) {
  throw new Error(
    'Missing required environment variable: NEXT_PUBLIC_PHOTOS_BASE_URL (run `pnpm photos:upload` for the value)'
  )
}

export const env = {
  DATABASE_URL: process.env.DATABASE_URL!,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY!,
  STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET!,
  CRON_SECRET: process.env.CRON_SECRET!,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD!,
}
