'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { createEvent, updateEvent } from '@/lib/actions/events'
import type { Event, EventType } from '@/lib/db/schema'

type Props = {
  mode: 'create' | 'edit'
  initial?: Event
}

function toDatetimeLocal(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

export function EventForm({ mode, initial }: Props) {
  const router = useRouter()
  const t = useTranslations('Admin.eventForm')

  const [title, setTitle] = useState(initial?.title ?? '')
  const [dateStr, setDateStr] = useState(
    initial ? toDatetimeLocal(new Date(initial.date)) : ''
  )
  const [type, setType] = useState<EventType>(initial?.type ?? 'cyclo')
  const [distances, setDistances] = useState(initial?.distances ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [isTentative, setIsTentative] = useState(initial?.isTentative ?? false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (!title.trim()) throw new Error(t('titleRequired'))
      if (!dateStr) throw new Error(t('dateRequired'))

      const input = {
        title,
        date: new Date(dateStr),
        type,
        distances,
        description,
        isTentative,
      }

      if (mode === 'create') {
        await createEvent(input)
      } else if (initial) {
        await updateEvent(initial.id, input)
      }

      router.push('/admin/events')
      router.refresh()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t(mode === 'create' ? 'createFailed' : 'updateFailed'))
      setLoading(false)
    }
  }

  return (
    <div className="p-6 max-w-lg">
      <h1 className="text-xl font-bold uppercase tracking-wide text-hcc-text mb-6">
        {mode === 'create' ? t('createTitle') : t('editTitle')}
      </h1>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('labelTitle')}</Label>
          <Input
            type="text" required
            value={title} onChange={e => setTitle(e.target.value)}
            placeholder={t('placeholderTitle')}
            className="bg-hcc-surface border-hcc-border text-hcc-text"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('labelDate')}</Label>
          <Input
            type="datetime-local" required
            value={dateStr} onChange={e => setDateStr(e.target.value)}
            className="bg-hcc-surface border-hcc-border text-hcc-text"
          />
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('labelType')}</Label>
          <select
            required value={type} onChange={e => setType(e.target.value as EventType)}
            className="w-full rounded-lg border border-hcc-border bg-hcc-surface text-hcc-text px-3 py-2 text-sm"
          >
            <option value="cyclo">Cyclo</option>
            <option value="race">Race</option>
            <option value="run">Run</option>
            <option value="triathlon">Triathlon</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('labelDistances')}</Label>
          <Input
            type="text"
            value={distances} onChange={e => setDistances(e.target.value)}
            placeholder={t('placeholderDistances')}
            className="bg-hcc-surface border-hcc-border text-hcc-text"
          />
          <p className="text-xs text-hcc-muted">{t('distancesHint')}</p>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs uppercase tracking-widest text-hcc-muted">{t('labelDescription')}</Label>
          <textarea
            value={description} onChange={e => setDescription(e.target.value)}
            rows={3}
            className="w-full rounded-lg border border-hcc-border bg-hcc-surface text-hcc-text px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="flex items-start gap-2 cursor-pointer">
            <input
              type="checkbox" checked={isTentative}
              onChange={e => setIsTentative(e.target.checked)}
              className="mt-1 accent-hcc-accent"
            />
            <span>
              <span className="text-sm uppercase tracking-wide text-hcc-text font-bold">
                {t('labelTentative')}
              </span>
              <span className="block text-xs text-hcc-muted mt-0.5">{t('tentativeHint')}</span>
            </span>
          </label>
        </div>

        {error && <p className="text-sm text-hcc-failed">{error}</p>}

        <div className="flex gap-3">
          <Button
            type="submit" disabled={loading}
            className="bg-hcc-accent hover:bg-hcc-accent-hover text-hcc-bg font-bold uppercase tracking-wide"
          >
            {loading ? t('submitting') : (mode === 'create' ? t('submitCreate') : t('submitUpdate'))}
          </Button>
          <Button
            type="button" variant="outline" onClick={() => router.back()}
            className="border-hcc-border text-hcc-muted"
          >
            {t('cancel')}
          </Button>
        </div>
      </form>
    </div>
  )
}
