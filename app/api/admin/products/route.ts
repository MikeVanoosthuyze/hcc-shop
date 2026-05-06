import { NextResponse } from 'next/server'
import { getProductsWithVariants } from '@/lib/db/queries'

export async function GET() {
  const products = await getProductsWithVariants()
  return NextResponse.json(products)
}
