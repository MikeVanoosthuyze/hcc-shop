'use client'

import { useEffect, useState } from 'react'

export type IndicatorSection = {
  id: string
  num: string
  label: string
}

export function SectionIndicator({ sections }: { sections: IndicatorSection[] }) {
  const [active, setActive] = useState<string | null>(sections[0]?.id ?? null)

  useEffect(() => {
    if (sections.length === 0) return

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
        if (visible[0]) setActive(visible[0].target.id)
      },
      {
        // Active "zone" is the band from 30% to 50% of viewport height
        rootMargin: '-30% 0px -50% 0px',
        threshold: 0,
      },
    )

    for (const s of sections) {
      const el = document.getElementById(s.id)
      if (el) observer.observe(el)
    }

    return () => observer.disconnect()
  }, [sections])

  return (
    <nav
      aria-label="Section navigation"
      className="fixed right-4 lg:right-8 top-1/2 -translate-y-1/2 z-40 hidden md:flex flex-col gap-4 items-end"
    >
      {sections.map((s) => {
        const isActive = active === s.id
        return (
          <a
            key={s.id}
            href={`#${s.id}`}
            aria-current={isActive ? 'true' : undefined}
            className="group flex items-center gap-3 font-mono text-xs tracking-widest"
          >
            <span
              className={`uppercase tracking-wider text-[10px] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all ${
                isActive ? 'text-hcc-accent' : 'text-hcc-text'
              }`}
            >
              {s.label}
            </span>
            <span
              className={`transition-colors ${
                isActive ? 'text-hcc-accent' : 'text-hcc-muted group-hover:text-hcc-text'
              }`}
            >
              {s.num}
            </span>
            <span
              className={`block h-px transition-all duration-300 ${
                isActive
                  ? 'w-8 bg-hcc-accent'
                  : 'w-3 bg-hcc-border group-hover:w-5 group-hover:bg-hcc-text'
              }`}
            />
          </a>
        )
      })}
    </nav>
  )
}
