import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { password } = body as { password?: string }

  const expected = process.env.ADMIN_PASSWORD

  if (!password || !expected) {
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

  const response = NextResponse.redirect(new URL('/admin', request.url))
  response.cookies.set('admin_token', expected, {
    httpOnly: true,
    sameSite: 'strict',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 7,
    path: '/',
  })

  return response
}
