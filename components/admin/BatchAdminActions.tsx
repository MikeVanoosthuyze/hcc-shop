'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { confirmBatch, failBatch } from '@/lib/actions/batches'

export function BatchAdminActions({ batchId }: { batchId: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function handleAction(action: 'confirm' | 'fail') {
    const label = action === 'confirm' ? 'confirm' : 'fail'
    if (!confirm(`Are you sure you want to ${label} this batch?`)) return

    setLoading(true)
    try {
      if (action === 'confirm') {
        await confirmBatch(batchId)
      } else {
        await failBatch(batchId)
      }
      router.refresh()
    } catch (err) {
      alert(`Failed to ${label} batch: ${err}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex gap-2">
      <button
        onClick={() => handleAction('confirm')}
        disabled={loading}
        className="text-xs text-[#4ade80] hover:text-[#22c55e] uppercase tracking-wide disabled:opacity-50"
      >
        Confirm
      </button>
      <span className="text-[#2a2a2a]">|</span>
      <button
        onClick={() => handleAction('fail')}
        disabled={loading}
        className="text-xs text-[#f87171] hover:text-[#ef4444] uppercase tracking-wide disabled:opacity-50"
      >
        Fail
      </button>
    </div>
  )
}
