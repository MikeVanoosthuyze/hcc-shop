'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { confirmBatch, failBatch } from '@/lib/actions/batches'

export function BatchAdminActions({ batchId }: { batchId: string }) {
  const router = useRouter()
  const t = useTranslations('Admin.batchActions')
  const [loading, setLoading] = useState(false)

  async function handleAction(action: 'confirm' | 'fail') {
    const prompt = action === 'confirm' ? t('confirmPrompt') : t('failPrompt')
    if (!confirm(prompt)) return

    setLoading(true)
    try {
      const result = action === 'confirm'
        ? await confirmBatch(batchId)
        : await failBatch(batchId)
      if (result.errors > 0) {
        alert(t('partialFailure', { count: result.errors }))
      }
      router.refresh()
    } catch (err) {
      alert(String(err))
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
        {t('confirm')}
      </button>
      <span className="text-[#2a2a2a]">|</span>
      <button
        onClick={() => handleAction('fail')}
        disabled={loading}
        className="text-xs text-[#f87171] hover:text-[#ef4444] uppercase tracking-wide disabled:opacity-50"
      >
        {t('fail')}
      </button>
    </div>
  )
}
