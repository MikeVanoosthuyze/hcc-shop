import type { EventType } from '@/lib/db/schema'

// One place for how each event type is shown (calendar, landing, admin).
// Labels live in messages/*.json under the matching key.

export const EVENT_TYPE_LABEL_KEY = {
  cyclo: 'typeCyclo',
  race: 'typeRace',
  run: 'typeRun',
  triathlon: 'typeTriathlon',
} as const satisfies Record<EventType, string>

export const EVENT_TYPE_BADGE: Record<EventType, string> = {
  cyclo: 'bg-hcc-accent/20 text-hcc-accent',
  race: 'bg-hcc-elevated text-hcc-muted',
  run: 'bg-hcc-text/10 text-hcc-text',
  triathlon: 'bg-sky-400/15 text-sky-300',
}

// Options for the admin event form, in display order
export const EVENT_TYPES: EventType[] = ['cyclo', 'race', 'run', 'triathlon']
