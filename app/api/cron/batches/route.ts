import { NextRequest, NextResponse } from 'next/server'
import { timingSafeEqual } from 'crypto'
import { processExpiredBatches } from '@/lib/actions/batches'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

function isValidSecret(provided: string | null): boolean {
  const expected = process.env.CRON_SECRET
  if (!expected || !provided) return false

  try {
    return timingSafeEqual(
      Buffer.from(provided, 'utf8'),
      Buffer.from(expected, 'utf8')
    )
  } catch {
    return false
  }
}

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const token = authHeader?.replace('Bearer ', '') ?? null

  if (!isValidSecret(token)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const result = await processExpiredBatches()

    console.log(`[cron] Processed expired batches:`, result)

    return NextResponse.json({
      ok: true,
      confirmed: result.confirmed,
      failed: result.failed,
      timestamp: new Date().toISOString(),
    })
  } catch (error) {
    console.error('[cron] Error processing batches:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
