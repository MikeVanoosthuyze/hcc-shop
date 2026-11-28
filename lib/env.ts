import { isBuildPhase } from './build-phase'

// Written as literal `process.env.X` reads on purpose: Next.js inlines
// NEXT_PUBLIC_* values at build time only for literal references. In a
// container those values exist only in the build, not in the runtime env,
// so a dynamic `process.env[key]` lookup would wrongly report them missing.
const values = {
  DATABASE_URL: process.env.DATABASE_URL,
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY,
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY,
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET,
  CRON_SECRET: process.env.CRON_SECRET,
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD,
}

// Checked when the server starts (see instrumentation.node.ts), not during
// `next build`: secrets are only provided at runtime. The Dockerfile refuses
// to build without the NEXT_PUBLIC_* values.
if (!isBuildPhase) {
  for (const [key, value] of Object.entries(values)) {
    if (!value) {
      throw new Error(`Missing required environment variable: ${key}`)
    }
  }
}

export const env = {
  DATABASE_URL: values.DATABASE_URL!,
  STRIPE_SECRET_KEY: values.STRIPE_SECRET_KEY!,
  STRIPE_PUBLISHABLE_KEY: values.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!,
  STRIPE_WEBHOOK_SECRET: values.STRIPE_WEBHOOK_SECRET!,
  CRON_SECRET: values.CRON_SECRET!,
  ADMIN_PASSWORD: values.ADMIN_PASSWORD!,
}
