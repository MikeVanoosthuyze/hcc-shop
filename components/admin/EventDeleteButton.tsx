'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { deleteEvent } from '@/lib/actions/events'

export function EventDeleteButton({ eventId }: { eventId: string }) {
  const router = useRouter()
  const t = useTranslations('Admin.events')
  const [loading, setLoading] = useState(false)

  async function handleDelete() {
    if (!confirm(t('deletePrompt'))) return
    setLoading(true)
    try {
      await deleteEvent(eventId)
      router.refresh()
    } catch (err) {
      alert(String(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <button
      onClick={handleDelete}
      disabled={loading}
      className="text-xs text-hcc-failed hover:text-red-400 uppercase tracking-wide disabled:opacity-50"
    >
      {t('delete')}
    </button>
  )
}
