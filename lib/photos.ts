import fs from 'fs'
import path from 'path'

// Photos that already have a "role" elsewhere on the site — exclude from the moments pool
const RESERVED_FILES = new Set([
  'hero.jpg',
  'about.jpg',
  'meeting-point.jpg',
  'closing.jpg',
])

const PHOTO_DIRS = ['public/images/landing', 'public/images/calendar']

export type Photo = {
  src: string
  filename: string
  width: number
  height: number
}

/** Read just the JPEG header to get image dimensions without decoding the file. */
function readJpegDimensions(filepath: string): { width: number; height: number } | null {
  const fd = fs.openSync(filepath, 'r')
  try {
    const buf = Buffer.alloc(65536)
    const bytesRead = fs.readSync(fd, buf, 0, 65536, 0)
    if (bytesRead < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null
    let i = 2
    while (i + 9 < bytesRead) {
      if (buf[i] !== 0xff) return null
      const marker = buf[i + 1]
      // SOF markers (Start Of Frame) — width/height live at offset +5 (height) and +7 (width)
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 && // DHT
        marker !== 0xc8 && // JPG (reserved)
        marker !== 0xcc    // DAC
      ) {
        const height = buf.readUInt16BE(i + 5)
        const width = buf.readUInt16BE(i + 7)
        return { width, height }
      }
      const segLen = buf.readUInt16BE(i + 2)
      i += 2 + segLen
    }
    return null
  } finally {
    fs.closeSync(fd)
  }
}

let cached: Photo[] | null = null

export function getAllPhotos(): Photo[] {
  if (cached) return cached

  const photos: Photo[] = []
  const seen = new Set<string>()

  for (const dir of PHOTO_DIRS) {
    const absDir = path.join(process.cwd(), dir)
    if (!fs.existsSync(absDir)) continue

    for (const f of fs.readdirSync(absDir)) {
      if (!/\.jpe?g$/i.test(f)) continue
      if (RESERVED_FILES.has(f)) continue
      if (f.includes(' (1)')) continue // skip "Copy" duplicates
      if (seen.has(f)) continue
      seen.add(f)

      const dims = readJpegDimensions(path.join(absDir, f))
      if (!dims) continue

      const url = '/' + dir.replace(/^public\//, '') + '/' + f
      photos.push({
        src: url.replace(/\\/g, '/'),
        filename: f,
        ...dims,
      })
    }
  }

  cached = photos.sort((a, b) => a.filename.localeCompare(b.filename))
  return cached
}
