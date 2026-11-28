import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema'
import { isBuildPhase } from '@/lib/build-phase'

if (!process.env.DATABASE_URL && !isBuildPhase) {
  throw new Error('DATABASE_URL environment variable is not set')
}

// postgres.js connects lazily on the first query, so creating the client
// during `next build` (without DATABASE_URL) opens no connection.
const client = postgres(process.env.DATABASE_URL ?? '', {
  prepare: false, // Required for Supabase transaction mode pooler
})

export const db = drizzle(client, { schema })
