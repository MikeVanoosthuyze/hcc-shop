'use client'

import dynamic from 'next/dynamic'

const LocationMapInner = dynamic(() => import('./LocationMapInner'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-hcc-elevated animate-pulse rounded-xl" />
  ),
})

type Props = {
  lat: number
  lng: number
  zoom?: number
  className?: string
}

export default function LocationMap(props: Props) {
  return <LocationMapInner {...props} />
}
