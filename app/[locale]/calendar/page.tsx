import { getTranslations, getLocale } from 'next-intl/server'
import Image from 'next/image'
import { CalendarDays, AlertCircle, LayoutGrid, List } from 'lucide-react'
import { getEventsForPublic } from '@/lib/db/queries'
import { Link } from '@/i18n/navigation'
import { cn } from '@/lib/utils'
import { photoUrl, SITE_PHOTOS } from '@/lib/photos'
import type { Event } from '@/lib/db/schema'

export const dynamic = 'force-dynamic'

type View = 'grid' | 'list'

type Props = { searchParams: Promise<{ view?: string }> }

function groupByMonth(events: Event[], locale: string) {
  const formatter = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-BE' : 'en-BE', {
    month: 'long',
    year: 'numeric',
  })

  const groups = new Map<string, Event[]>()
  for (const ev of events) {
    const key = formatter.format(new Date(ev.date))
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(ev)
  }
  return Array.from(groups.entries())
}

export default async function CalendarPage({ searchParams }: Props) {
  const { view: viewParam } = await searchParams
  const view: View = viewParam === 'list' ? 'list' : 'grid'

  const [t, locale, allEvents] = await Promise.all([
    getTranslations('Calendar'),
    getLocale(),
    getEventsForPublic(),
  ])

  const now = new Date()
  const upcoming = allEvents.filter(e => new Date(e.date) >= now)
  const past = allEvents.filter(e => new Date(e.date) < now).reverse()
  const hasTentative = upcoming.some(e => e.isTentative)

  // List view keeps month grouping for context; grid view flows all blocks together
  const upcomingGroups = groupByMonth(upcoming, locale)
  const pastGroups = groupByMonth(past, locale).reverse()

  return (
    <main className="min-h-screen bg-hcc-bg text-hcc-text">

      {/* ─── HERO ───────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-hcc-border min-h-[max(55vh,calc(100svh-3.5rem-22rem))] flex flex-col">
        <Image
          src={photoUrl(SITE_PHOTOS.calendarHero)}
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-linear-to-r from-hcc-bg/90 via-hcc-bg/40 to-transparent" />
        <div className="absolute inset-0 bg-linear-to-t from-hcc-bg/70 via-transparent to-transparent" />
        <div className="relative flex-1 max-w-6xl w-full mx-auto px-4 md:px-8 py-12 md:py-16 flex flex-col justify-center">
          <p className="hcc-label mb-3 text-hcc-accent">{t('label')}</p>
          <h1 className="text-4xl md:text-6xl font-black uppercase tracking-widest leading-[0.95] mb-4">
            {t('title')}
          </h1>
          <p className="text-sm md:text-base text-hcc-muted max-w-xl leading-relaxed">
            {t('subtitle')}
          </p>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 md:px-8 py-8 md:py-10 space-y-16">

        {/* ─── VIEW TOGGLE ──────────────────────────────────── */}
        {allEvents.length > 0 && (
          <div className="flex justify-end -mb-8">
            <div className="inline-flex items-center gap-1 border border-hcc-border rounded-lg p-1">
              <ViewToggleButton view="grid" active={view === 'grid'} label={t('viewGrid')} icon={LayoutGrid} />
              <ViewToggleButton view="list" active={view === 'list'} label={t('viewList')} icon={List} />
            </div>
          </div>
        )}

        {/* ─── EMPTY STATE ──────────────────────────────────── */}
        {allEvents.length === 0 && (
          <div className="text-center py-24">
            <CalendarDays className="w-12 h-12 text-hcc-border mx-auto mb-4" />
            <p className="text-hcc-muted">{t('empty')}</p>
          </div>
        )}

        {/* ─── UPCOMING ──────────────────────────────────────── */}
        {upcoming.length > 0 && (
          <section>
            <h2 className="hcc-label mb-6 text-hcc-accent">{t('upcomingEvents')}</h2>
            {view === 'grid' ? (
              <EventGrid events={upcoming} locale={locale} t={t} dimmed={false} />
            ) : (
              <div className="space-y-10">
                {upcomingGroups.map(([month, evs]) => (
                  <EventListGroup key={month} month={month} events={evs} locale={locale} t={t} dimmed={false} />
                ))}
              </div>
            )}
            {hasTentative && (
              <div className="mt-8 flex items-start gap-2 text-xs text-hcc-muted">
                <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <p>{t('tentativeNote')}</p>
              </div>
            )}
          </section>
        )}

        {/* ─── PAST ─────────────────────────────────────────── */}
        {past.length > 0 && (
          <section>
            <h2 className="hcc-label mb-6">{t('pastEvents')}</h2>
            <div className="opacity-60">
              {view === 'grid' ? (
                <EventGrid events={past} locale={locale} t={t} dimmed />
              ) : (
                <div className="space-y-10">
                  {pastGroups.map(([month, evs]) => (
                    <EventListGroup key={month} month={month} events={evs} locale={locale} t={t} dimmed />
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>
    </main>
  )
}

// ─── View toggle ──────────────────────────────────────────────────────────

function ViewToggleButton({
  view, active, label, icon: Icon,
}: { view: View; active: boolean; label: string; icon: typeof LayoutGrid }) {
  return (
    <Link
      href={view === 'grid' ? '/calendar' : `/calendar?view=${view}`}
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide px-3 py-1.5 rounded-md transition-colors',
        active
          ? 'bg-hcc-accent text-hcc-bg'
          : 'text-hcc-muted hover:text-hcc-text'
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">{label}</span>
    </Link>
  )
}

// ─── Grid view: one dense, continuous grid ───────────────────────────────

type GridProps = {
  events: Event[]
  locale: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any
  dimmed: boolean
}

function EventGrid({ events, locale, t, dimmed }: GridProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {events.map(ev => (
        <EventCard key={ev.id} event={ev} locale={locale} t={t} dimmed={dimmed} />
      ))}
    </div>
  )
}

// ─── List view: grouped by month ──────────────────────────────────────────

type ListGroupProps = {
  month: string
  events: Event[]
  locale: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any
  dimmed: boolean
}

function EventListGroup({ month, events, locale, t, dimmed }: ListGroupProps) {
  return (
    <div>
      <p className="text-xs tracking-widest font-bold text-hcc-muted mb-4 capitalize">
        {month}
      </p>
      <ul className="divide-y divide-hcc-border border-y border-hcc-border">
        {events.map(ev => (
          <EventRow key={ev.id} event={ev} locale={locale} t={t} dimmed={dimmed} />
        ))}
      </ul>
    </div>
  )
}

// ─── Grid card view ───────────────────────────────────────────────────────

type CardProps = {
  event: Event
  locale: string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  t: any
  dimmed: boolean
}

function EventCard({ event: ev, locale, t, dimmed }: CardProps) {
  const date = new Date(ev.date)
  const dayFormatter = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-BE' : 'en-BE', { day: '2-digit' })
  const monthShortFormatter = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-BE' : 'en-BE', { month: 'short' })
  const weekdayFormatter = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-BE' : 'en-BE', { weekday: 'short' })

  return (
    <div className="group relative">
      <article className="rounded-xl border border-hcc-border bg-hcc-surface p-5 overflow-hidden">
        <span
          className={cn(
            'absolute top-3 right-3 text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded-full',
            ev.type === 'cyclo'
              ? 'bg-hcc-accent/20 text-hcc-accent'
              : ev.type === 'run'
                ? 'bg-hcc-text/10 text-hcc-text'
                : 'bg-hcc-elevated text-hcc-muted'
          )}
        >
          {ev.type === 'cyclo' ? t('typeCyclo') : ev.type === 'run' ? t('typeRun') : t('typeRace')}
        </span>

        <div className="flex items-baseline gap-2 mb-4">
          <span className="text-4xl md:text-5xl font-black leading-none tabular-nums text-hcc-text">
            {dayFormatter.format(date)}
          </span>
          <div className="flex flex-col leading-tight">
            <span className="text-xs uppercase font-bold text-hcc-accent tracking-wide">
              {monthShortFormatter.format(date).replace('.', '')}
            </span>
            <span className="text-[10px] uppercase tracking-widest text-hcc-muted">
              {weekdayFormatter.format(date).replace('.', '')}
            </span>
          </div>
        </div>

        <h3 className="text-base font-bold uppercase tracking-wide text-hcc-text leading-tight mb-2 min-h-10">
          {ev.title}
          {ev.isTentative && <span className="text-hcc-accent ml-1">*</span>}
        </h3>

        {ev.distances && (
          <p className="text-xs text-hcc-muted font-mono">{ev.distances}</p>
        )}

        {ev.description && !dimmed && (
          <p className="text-xs text-hcc-muted mt-2 leading-relaxed">{ev.description}</p>
        )}
      </article>

      {/* Animated stroke OUTSIDE the card's overflow-hidden — traces the outer edge on hover */}
      {!dimmed && (
        <svg
          aria-hidden
          className="absolute inset-0 w-full h-full pointer-events-none text-hcc-accent"
        >
          <rect
            x="1"
            y="1"
            width="calc(100% - 2px)"
            height="calc(100% - 2px)"
            rx="11"
            ry="11"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100}
            className="transition-[stroke-dashoffset] duration-700 ease-out group-hover:[stroke-dashoffset:0]"
          />
        </svg>
      )}
    </div>
  )
}

// ─── List row view ────────────────────────────────────────────────────────

function EventRow({ event: ev, locale, t, dimmed }: CardProps) {
  const date = new Date(ev.date)
  const dayFormatter = new Intl.DateTimeFormat(locale === 'nl' ? 'nl-BE' : 'en-BE', {
    day: '2-digit', month: '2-digit',
  })

  return (
    <li className="flex items-start gap-6 md:gap-10 py-5">
      <span className="font-black text-2xl md:text-3xl text-hcc-text tabular-nums shrink-0 min-w-25">
        {dayFormatter.format(date)}
      </span>
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline gap-2 flex-wrap">
          <h3 className="text-lg md:text-xl font-bold uppercase tracking-wide text-hcc-text">
            {ev.title}
          </h3>
          {ev.isTentative && <span className="text-hcc-accent font-bold">*</span>}
        </div>
        {ev.distances && (
          <p className="text-sm text-hcc-muted font-mono mt-0.5">{ev.distances}</p>
        )}
        {ev.description && !dimmed && (
          <p className="text-xs text-hcc-muted mt-1.5">{ev.description}</p>
        )}
      </div>
      <span className={cn(
        'text-xs uppercase tracking-wide font-bold px-2.5 py-1 rounded-full shrink-0 hidden sm:inline-block',
        ev.type === 'cyclo'
          ? 'bg-hcc-accent/20 text-hcc-accent'
          : ev.type === 'run'
            ? 'bg-hcc-text/10 text-hcc-text'
            : 'bg-hcc-elevated text-hcc-muted'
      )}>
        {ev.type === 'cyclo' ? t('typeCyclo') : ev.type === 'run' ? t('typeRun') : t('typeRace')}
      </span>
    </li>
  )
}
