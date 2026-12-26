// Renders the raster favicons from the SVG source (app/(admin)/icon.svg):
// apple-icon.png (180), public/brand/icon-192.png and icon-512.png, and a
// favicon.ico holding 16/32/48 px PNG frames. Run: npx tsx scripts/generate-favicons.ts
import { readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'

const SOURCE = 'app/(admin)/icon.svg'
const svg = readFileSync(SOURCE)
const png = (size: number) => sharp(svg, { density: 600 }).resize(size, size).png().toBuffer()

// ICO container: 6-byte header, a 16-byte entry per image, then the PNG data.
function ico(frames: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(1, 2) // type: icon
  header.writeUInt16LE(frames.length, 4)
  let offset = 6 + 16 * frames.length
  const entries = frames.map(({ size, data }) => {
    const e = Buffer.alloc(16)
    e.writeUInt8(size, 0)
    e.writeUInt8(size, 1)
    e.writeUInt16LE(1, 4) // colour planes
    e.writeUInt16LE(32, 6) // bits per pixel
    e.writeUInt32LE(data.length, 8)
    e.writeUInt32LE(offset, 12)
    offset += data.length
    return e
  })
  return Buffer.concat([header, ...entries, ...frames.map((f) => f.data)])
}

async function main() {
  writeFileSync('app/(admin)/apple-icon.png', await png(180))
  writeFileSync('public/brand/icon-192.png', await png(192))
  writeFileSync('public/brand/icon-512.png', await png(512))
  const frames = await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(size) })))
  writeFileSync('app/(admin)/favicon.ico', ico(frames))
  console.log('Favicons written from', SOURCE)
}

main()
