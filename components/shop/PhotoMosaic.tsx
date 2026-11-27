import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { ArrowRight } from 'lucide-react'
import { getAllPhotos, type Photo } from '@/lib/photos'

type Props = {
  ctaLabel?: string
}

export function PhotoMosaic({ ctaLabel }: Props) {
  const all = getAllPhotos()
  if (all.length === 0) return null

  // Take 7 evenly-spaced photos
  const step = Math.max(1, Math.floor(all.length / 7))
  const picks: Photo[] = []
  for (let i = 0; i < all.length && picks.length < 7; i += step) {
    picks.push(all[i])
  }
  while (picks.length < 7) picks.push(all[picks.length % all.length])

  return (
    <section className="relative border-b border-hcc-border bg-hcc-bg">
      <div className="max-w-7xl mx-auto px-4 md:px-8 py-12 md:py-16">
        <div className="flex items-end justify-between flex-wrap gap-4 mb-8">
          <p className="font-mono text-sm text-hcc-accent tracking-widest">
            ////03
          </p>
          {ctaLabel && (
            <Link
              href="/moments"
              className="hcc-label hover:text-hcc-accent transition-colors inline-flex items-center gap-1.5"
            >
              {ctaLabel}
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>

        {/* Desktop: 4×3 bento — big-left, 4 medium top-right, 2 wide bottom.
            Mobile: simple 2-col stack. */}
        <div className="grid grid-cols-2 md:grid-cols-4 md:grid-rows-3 gap-2 md:gap-3 aspect-[3/4] md:aspect-[4/3]">
          <MosaicCell photo={picks[0]} className="col-span-2 row-span-2" priority />
          <MosaicCell photo={picks[1]} />
          <MosaicCell photo={picks[2]} />
          <MosaicCell photo={picks[3]} />
          <MosaicCell photo={picks[4]} />
          <MosaicCell photo={picks[5]} className="col-span-2" />
          <MosaicCell photo={picks[6]} className="col-span-2" />
        </div>
      </div>
    </section>
  )
}

function MosaicCell({
  photo,
  className = '',
  priority = false,
}: {
  photo: Photo
  className?: string
  priority?: boolean
}) {
  return (
    <div
      className={`relative bg-hcc-elevated overflow-hidden rounded-lg group ${className}`}
    >
      <Image
        src={photo.src}
        alt=""
        fill
        sizes="(min-width: 1024px) 50vw, 100vw"
        className="object-cover transition-transform duration-700 group-hover:scale-105"
        priority={priority}
      />
    </div>
  )
}
