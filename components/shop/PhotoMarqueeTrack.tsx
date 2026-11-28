'use client'

import { useRef, useState, useEffect } from 'react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import Image from 'next/image'
import type { Photo } from '@/lib/photos'

type Props = {
  photos: Photo[]
  height: number
  /** 'left' = photos scroll to the left (default), 'right' = scroll to the right */
  direction?: 'left' | 'right'
}

const SPEED_PX_PER_SEC = 35

export function PhotoMarqueeTrack({ photos, height, direction = 'left' }: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const [dragging, setDragging] = useState(false)
  const [paused, setPaused] = useState(false)
  const dragState = useRef({ startX: 0, scrollLeft: 0 })
  const initialized = useRef(false)

  // Auto-scroll via rAF. Photos are duplicated, so when we pass the first
  // copy we wrap — looks seamless because the second copy is identical.
  useEffect(() => {
    if (paused) return
    const el = ref.current
    if (!el) return

    // On first run, seed right-direction tracks at the midpoint so they
    // immediately have somewhere to scroll back to.
    if (!initialized.current && direction === 'right') {
      const hw = el.scrollWidth / 2
      if (hw > 0) el.scrollLeft = hw
    }
    initialized.current = true

    let frame = 0
    let last: number | null = null
    const speed = direction === 'right' ? -SPEED_PX_PER_SEC : SPEED_PX_PER_SEC

    const tick = (now: number) => {
      if (last === null) last = now
      const dt = (now - last) / 1000
      last = now
      const elNow = ref.current
      if (elNow) {
        const halfWidth = elNow.scrollWidth / 2
        let next = elNow.scrollLeft + speed * dt
        if (halfWidth > 0) {
          while (next >= halfWidth) next -= halfWidth
          while (next < 0) next += halfWidth
        }
        elNow.scrollLeft = next
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [paused, direction])

  function handleMouseDown(e: ReactMouseEvent<HTMLDivElement>) {
    if (!ref.current) return
    setDragging(true)
    setPaused(true)
    dragState.current = {
      startX: e.pageX,
      scrollLeft: ref.current.scrollLeft,
    }
  }

  function handleMouseMove(e: ReactMouseEvent<HTMLDivElement>) {
    if (!dragging || !ref.current) return
    e.preventDefault()
    const dx = e.pageX - dragState.current.startX
    ref.current.scrollLeft = dragState.current.scrollLeft - dx
  }

  function endDrag() {
    setDragging(false)
  }

  return (
    <div
      ref={ref}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={endDrag}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => {
        endDrag()
        setPaused(false)
      }}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      className={`overflow-x-auto overflow-y-hidden select-none [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
        dragging ? 'cursor-grabbing' : 'cursor-grab'
      }`}
    >
      <div className="flex gap-3 px-6" style={{ height: `${height}px` }}>
        {[...photos, ...photos].map((p, i) => (
          <div
            key={`${i}-${p.filename}`}
            className="relative shrink-0 bg-hcc-elevated overflow-hidden"
            style={{
              height: `${height}px`,
              width: `${height * 1.5}px`,
            }}
            aria-hidden={i >= photos.length}
          >
            <Image
              src={p.src}
              alt=""
              fill
              sizes={`${Math.ceil(height * 1.5)}px`}
              className="object-cover pointer-events-none"
              draggable={false}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
