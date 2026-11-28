import createMiddleware from 'next-intl/middleware'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'
import { routing } from './i18n/routing'
import { ADMIN_SESSION_COOKIE, isValidAdminSessionToken } from './lib/admin-session'

const intlMiddleware = createMiddleware(routing)

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // Page-level gate only. Admin Server Actions check the session themselves
  // (requireAdmin), because they can be called without going through /admin.
  if (pathname.startsWith('/admin') && !pathname.startsWith('/admin/login')) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value

    if (!isValidAdminSessionToken(token)) {
      return NextResponse.redirect(new URL('/admin/login', request.url))
    }

    return NextResponse.next()
  }

  if (pathname.startsWith('/admin') || pathname.startsWith('/api')) {
    return NextResponse.next()
  }

  return intlMiddleware(request)
}

export const config = {
  matcher: [
    '/admin/:path*',
    // Static folders in public/ must bypass next-intl, or it rewrites them
    // to /nl/... and returns a 404 page instead of the file
    '/((?!_next/static|_next/image|favicon.ico|images|photos).*)',
  ],
}
