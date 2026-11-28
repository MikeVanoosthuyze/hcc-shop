import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  createAdminSessionToken,
} from '@/lib/admin-session'

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null)
  const password = (body as { password?: unknown } | null)?.password

  const expected = process.env.ADMIN_PASSWORD

  if (typeof password !== 'string' || !password || !expected) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }

  let valid = false
  try {
    valid = timingSafeEqual(
      Buffer.from(password, 'utf8'),
      Buffer.from(expected, 'utf8')
    )
  } catch {
    valid = false
  }

  if (!valid) {
    return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 })
  }

  // No redirect: behind a container ingress request.url holds the internal
  // address (http://0.0.0.0:3000). The login page navigates to /admin itself.
  const response = NextResponse.json({ ok: true })
  response.cookies.set(ADMIN_SESSION_COOKIE, createAdminSessionToken(), {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: ADMIN_SESSION_MAX_AGE,
    path: '/',
  })
  // Legacy cookie that held the plain password — make sure it is gone.
  response.cookies.delete('admin_token')

  return response
}
