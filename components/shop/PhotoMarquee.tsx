import { getAllPhotos, type Photo } from '@/lib/photos'
import { PhotoMarqueeTrack } from './PhotoMarqueeTrack'

type Props = {
  /** Max photos shown in the strip per row (default 14) */
  limit?: number
  /** Strip height in px (default 220) */
  height?: number
  /** Two rows scrolling in opposite directions */
  dual?: boolean
  /** DOM id for anchor links / section indicator */
  id?: string
}

export function PhotoMarquee({ limit = 14, height = 220, dual = false, id }: Props) {
  const all = getAllPhotos()
  if (all.length === 0) return null

  // Sample evenly across the full set
  const totalNeeded = dual ? limit * 2 : limit
  const step = Math.max(1, Math.floor(all.length / totalNeeded))
  const sample: Photo[] = []
  for (let i = 0; i < all.length && sample.length < totalNeeded; i += step) {
    sample.push(all[i])
  }

  const rowHeight = dual ? Math.round(height * 0.75) : height

  // Split alternating photos between rows so neighbours differ
  const topPhotos = dual ? sample.filter((_, i) => i % 2 === 0) : sample
  const bottomPhotos = dual ? sample.filter((_, i) => i % 2 === 1) : []

  return (
    <section id={id} className="relative border-b border-hcc-border bg-hcc-bg overflow-hidden">
      <div className={dual ? 'flex flex-col gap-3 py-3' : ''}>
        <PhotoMarqueeTrack photos={topPhotos} height={rowHeight} direction="left" />
        {dual && (
          <PhotoMarqueeTrack
            photos={bottomPhotos}
            height={rowHeight}
            direction="right"
          />
        )}
      </div>

      {/* Edge fade masks */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-linear-to-r from-hcc-bg to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-linear-to-l from-hcc-bg to-transparent" />
    </section>
  )
}
