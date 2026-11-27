import Image from 'next/image'
import { Link } from '@/i18n/navigation'
import { ArrowRight } from 'lucide-react'
import { getAllPhotos, type Photo } from '@/lib/photos'

// Desktop scatter slots — hand-tuned for a "pinned to corkboard" feel.
// Percentages relative to the container; rotation in degrees; z controls stacking.
const SLOTS = [
  { left: 4, top: 6, rotate: -7, z: 2, w: 190 },
  { left: 22, top: 2, rotate: 5, z: 3, w: 210 },
  { left: 41, top: 12, rotate: -4, z: 4, w: 200 },
  { left: 60, top: 4, rotate: 7, z: 3, w: 200 },
  { left: 78, top: 14, rotate: -5, z: 5, w: 180 },
  { left: 8, top: 48, rotate: 6, z: 6, w: 210 },
  { left: 35, top: 54, rotate: -8, z: 7, w: 200 },
  { left: 62, top: 46, rotate: 4, z: 5, w: 210 },
]

type Props = {
  ctaLabel?: string
}

export function PhotoScatter({ ctaLabel }: Props) {
  const all = getAllPhotos()
  if (all.length === 0) return null

  const step = Math.max(1, Math.floor(all.length / SLOTS.length))
  const picks: Photo[] = []
  for (let i = 0; i < all.length && picks.length < SLOTS.length; i += step) {
    picks.push(all[i])
  }
  while (picks.length < SLOTS.length) picks.push(all[picks.length % all.length])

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

        {/* Mobile: simple grid of polaroids, no scatter (would be too cramped) */}
        <div className="md:hidden grid grid-cols-2 gap-4">
          {picks.map((p, i) => (
            <div
              key={p.filename}
              className="bg-hcc-text p-2 pb-8 shadow-xl"
              style={{ transform: `rotate(${i % 2 === 0 ? -2 : 2}deg)` }}
            >
              <div className="relative aspect-square bg-hcc-elevated">
                <Image
                  src={p.src}
                  alt=""
                  fill
                  sizes="50vw"
                  className="object-cover"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Desktop: scattered polaroids with hover-to-straighten */}
        <div className="hidden md:block relative h-160">
          {SLOTS.map((slot, i) => {
            const p = picks[i]
            return (
              <div
                key={p.filename}
                className="hcc-polaroid absolute"
                style={
                  {
                    left: `${slot.left}%`,
                    top: `${slot.top}%`,
                    width: `${slot.w}px`,
                    '--rotate': `${slot.rotate}deg`,
                    '--z': slot.z,
                  } as React.CSSProperties
                }
              >
                <div className="bg-hcc-text p-2.5 pb-10 shadow-2xl">
                  <div className="relative aspect-square bg-hcc-elevated overflow-hidden">
                    <Image
                      src={p.src}
                      alt=""
                      fill
                      sizes={`${slot.w}px`}
                      className="object-cover"
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
