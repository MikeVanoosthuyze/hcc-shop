import { NextResponse } from 'next/server'
import { ADMIN_SESSION_COOKIE } from '@/lib/admin-session'

export async function GET() {
  // Relative Location: behind a container ingress, request.url carries the
  // server's internal address (http://0.0.0.0:3000), not the public host.
  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: '/admin/login' },
  })
  response.cookies.delete(ADMIN_SESSION_COOKIE)
  response.cookies.delete('admin_token') // legacy cookie
  return response
}
