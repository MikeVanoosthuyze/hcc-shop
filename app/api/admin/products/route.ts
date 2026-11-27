import { NextRequest, NextResponse } from 'next/server'
import { getProductsWithVariants } from '@/lib/db/queries'
import { ADMIN_SESSION_COOKIE, isValidAdminSessionToken } from '@/lib/admin-session'

export async function GET(request: NextRequest) {
  // /api/* is not covered by the /admin check in proxy.ts
  if (!isValidAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const products = await getProductsWithVariants()
  return NextResponse.json(products)
}
