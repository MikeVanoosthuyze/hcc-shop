import { notFound } from 'next/navigation'
import { getEventById } from '@/lib/db/queries'
import { EventForm } from '@/components/admin/EventForm'

type Props = { params: Promise<{ id: string }> }

export default async function EditEventPage({ params }: Props) {
  const { id } = await params
  const event = await getEventById(id)
  if (!event) notFound()

  return <EventForm mode="edit" initial={event} />
}
