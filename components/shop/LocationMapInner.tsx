'use client'

import { MapContainer, TileLayer, Marker } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

const accentIcon = L.divIcon({
  className: 'hcc-map-marker',
  html: `
    <span style="position:relative;display:inline-flex;width:18px;height:18px;">
      <span style="position:absolute;inset:0;border-radius:9999px;background:#e8a0a0;opacity:0.5;animation:hcc-ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>
      <span style="position:relative;display:inline-flex;width:18px;height:18px;border-radius:9999px;background:#e8a0a0;border:2px solid #0a0a0a;box-shadow:0 4px 12px rgba(0,0,0,0.5);"></span>
    </span>
  `,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
})

type Props = {
  lat: number
  lng: number
  zoom?: number
  className?: string
}

export default function LocationMapInner({ lat, lng, zoom = 16, className }: Props) {
  return (
    <MapContainer
      center={[lat, lng]}
      zoom={zoom}
      scrollWheelZoom={false}
      zoomControl={false}
      className={className}
      style={{ background: '#0a0a0a' }}
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OSM</a> &copy; <a href="https://carto.com/attributions">CARTO</a>'
        subdomains={['a', 'b', 'c', 'd']}
      />
      <Marker position={[lat, lng]} icon={accentIcon} />
    </MapContainer>
  )
}
