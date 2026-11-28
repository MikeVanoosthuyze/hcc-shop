'use server'

// Admin-only Server Actions. Every export of this file is reachable via a
// direct POST request, so each one checks the admin session first.

import { requireAdmin } from '@/lib/admin-auth'
import * as batchDomain from '@/lib/domain/batches'
import type { CreateBatchInput, SettleResult } from '@/lib/domain/batches'
import type { Batch } from '@/lib/db/schema'

export async function confirmBatch(batchId: string): Promise<SettleResult> {
  await requireAdmin()
  return batchDomain.confirmBatch(batchId)
}

export async function failBatch(batchId: string): Promise<SettleResult> {
  await requireAdmin()
  return batchDomain.failBatch(batchId)
}

export async function createBatch(input: CreateBatchInput): Promise<Batch> {
  await requireAdmin()
  return batchDomain.createBatch(input)
}
