'use server'

// Admin-only Server Actions: each one checks the admin session first, because
// every export here is reachable via a direct POST request.

import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { events } from '@/lib/db/schema'
import type { Event, EventType } from '@/lib/db/schema'
import { requireAdmin } from '@/lib/admin-auth'

type CreateEventInput = {
  title: string
  date: Date
  type: EventType
  distances?: string
  description?: string
  isTentative?: boolean
}

export async function createEvent(input: CreateEventInput): Promise<Event> {
  await requireAdmin()
  if (!input.title.trim()) throw new Error('Title is required')
  if (!input.date) throw new Error('Date is required')

  const [event] = await db
    .insert(events)
    .values({
      title: input.title.trim(),
      date: input.date,
      type: input.type,
      distances: input.distances?.trim() || null,
      description: input.description?.trim() || null,
      isTentative: input.isTentative ?? false,
    })
    .returning()

  return event
}

export async function updateEvent(id: string, input: CreateEventInput): Promise<Event> {
  await requireAdmin()
  if (!input.title.trim()) throw new Error('Title is required')
  if (!input.date) throw new Error('Date is required')

  const [event] = await db
    .update(events)
    .set({
      title: input.title.trim(),
      date: input.date,
      type: input.type,
      distances: input.distances?.trim() || null,
      description: input.description?.trim() || null,
      isTentative: input.isTentative ?? false,
    })
    .where(eq(events.id, id))
    .returning()

  if (!event) throw new Error(`Event not found: ${id}`)
  return event
}

export async function deleteEvent(id: string): Promise<void> {
  await requireAdmin()
  await db.delete(events).where(eq(events.id, id))
}
