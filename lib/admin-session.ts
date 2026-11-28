import { createHmac, timingSafeEqual } from 'node:crypto'

export const ADMIN_SESSION_COOKIE = 'admin_session'
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24 * 7 // seconds

// Session token format: "<expiresAtMs>.<hmac-sha256 hex>", signed with
// ADMIN_PASSWORD. The cookie never contains the password itself, and changing
// the password invalidates every existing session.
function sign(expiresAt: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`hcc-admin-session:${expiresAt}`)
    .digest('hex')
}

export function createAdminSessionToken(): string {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret) throw new Error('ADMIN_PASSWORD environment variable is not set')

  const expiresAt = String(Date.now() + ADMIN_SESSION_MAX_AGE * 1000)
  return `${expiresAt}.${sign(expiresAt, secret)}`
}

export function isValidAdminSessionToken(token: string | undefined): boolean {
  const secret = process.env.ADMIN_PASSWORD
  if (!secret || !token) return false

  const parts = token.split('.')
  if (parts.length !== 2) return false

  const [expiresAt, signature] = parts
  if (!/^\d+$/.test(expiresAt) || Number(expiresAt) < Date.now()) return false

  const expected = Buffer.from(sign(expiresAt, secret), 'hex')
  const provided = Buffer.from(signature, 'hex')
  return provided.length === expected.length && timingSafeEqual(provided, expected)
}
