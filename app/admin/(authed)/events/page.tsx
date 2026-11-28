import Link from 'next/link'
import { Plus } from 'lucide-react'
import { getTranslations } from 'next-intl/server'
import { getAllEventsPaged } from '@/lib/db/queries'
import { Button } from '@/components/ui/button'
import { Pagination } from '@/components/admin/Pagination'
import { EventDeleteButton } from '@/components/admin/EventDeleteButton'
import type { EventType } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

type Props = { searchParams: Promise<{ page?: string }> }

const typeStyles: Record<EventType, string> = {
  cyclo: 'bg-hcc-accent/20 text-hcc-accent',
  race: 'bg-hcc-elevated text-hcc-muted',
  run: 'bg-hcc-text/10 text-hcc-text',
}

export default async function AdminEventsPage({ searchParams }: Props) {
  const { page: pageParam } = await searchParams
  const page = Math.max(1, parseInt(pageParam ?? '1', 10) || 1)

  const [pagedEvents, t] = await Promise.all([
    getAllEventsPaged({ page }),
    getTranslations('Admin.events'),
  ])
  const { items: events, total, totalPages } = pagedEvents

  const typeLabels: Record<EventType, string> = {
    cyclo: t('typeCyclo'),
    race: t('typeRace'),
    run: t('typeRun'),
  }

  return (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-bold uppercase tracking-wide text-hcc-text">
          {t('title')}
        </h1>
        <Link href="/admin/events/new">
          <Button size="sm" className="bg-hcc-accent hover:bg-hcc-accent-hover text-hcc-bg font-bold uppercase tracking-wide">
            <Plus className="w-4 h-4 mr-1" />
            {t('newEvent')}
          </Button>
        </Link>
      </div>

      {events.length === 0 ? (
        <p className="text-hcc-muted text-sm">{t('empty')}</p>
      ) : (
        <div className="rounded-xl border border-hcc-border overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-hcc-border bg-hcc-surface">
                {(['colDate', 'colTitle', 'colType', 'colDistances', 'colTentative', 'colActions'] as const).map(h => (
                  <th key={h} className="text-left px-4 py-3 text-xs uppercase tracking-widest text-hcc-muted font-medium">
                    {t(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {events.map(ev => (
                <tr key={ev.id} className="border-b border-hcc-border last:border-0 hover:bg-hcc-surface/50 transition-colors">
                  <td className="px-4 py-3 text-hcc-text font-mono">
                    {new Date(ev.date).toLocaleDateString('nl-BE', {
                      day: '2-digit', month: '2-digit', year: 'numeric',
                    })}
                  </td>
                  <td className="px-4 py-3 text-hcc-text font-medium">
                    <Link href={`/admin/events/${ev.id}/edit`} className="hover:text-hcc-accent">
                      {ev.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`text-xs uppercase tracking-wide font-bold px-2 py-0.5 rounded-full ${typeStyles[ev.type]}`}>
                      {typeLabels[ev.type]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-hcc-muted font-mono text-xs">{ev.distances ?? '—'}</td>
                  <td className="px-4 py-3 text-hcc-muted">
                    {ev.isTentative ? '*' : ''}
                  </td>
                  <td className="px-4 py-3 flex gap-2">
                    <Link href={`/admin/events/${ev.id}/edit`} className="text-xs text-hcc-text hover:text-hcc-accent uppercase tracking-wide">
                      {t('edit')}
                    </Link>
                    <span className="text-hcc-border">|</span>
                    <EventDeleteButton eventId={ev.id} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} total={total} baseUrl="/admin/events" />
    </div>
  )
}
