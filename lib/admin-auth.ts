import { cookies } from 'next/headers'
import { ADMIN_SESSION_COOKIE, isValidAdminSessionToken } from './admin-session'

/**
 * Throws unless the request carries a valid admin session.
 *
 * Call this at the top of every admin Server Action: Server Actions are
 * reachable via direct POST requests, so the /admin check in proxy.ts does
 * not protect them.
 */
export async function requireAdmin(): Promise<void> {
  const cookieStore = await cookies()
  if (!isValidAdminSessionToken(cookieStore.get(ADMIN_SESSION_COOKIE)?.value)) {
    throw new Error('Unauthorized')
  }
}
