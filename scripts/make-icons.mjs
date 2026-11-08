// Generates the app/installer icon set from build/icon.svg (npm run icons:build).
// Outputs: build/icon.png (1024), build/icon-256.png, build/icon.ico (PNG-embedded, 16..256).
// Pure sharp + hand-written ICO container; no network, no extra dependencies.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const buildDir = join(root, 'build')
await mkdir(buildDir, { recursive: true })
const svg = await readFile(join(buildDir, 'icon.svg'))

// A4 tile (LogoOptical `tile`); sizes <= 24 use the heavier `tileMicro` optical size.
const microSvg = await readFile(join(buildDir, 'icon-micro.svg'))
const render = (size) =>
  sharp(size <= 24 ? microSvg : svg, { density: 384 }).resize(size, size).png().toBuffer()

await writeFile(join(buildDir, 'icon.png'), await render(1024))
await writeFile(join(buildDir, 'icon-256.png'), await render(256))

const sizes = [16, 24, 32, 48, 64, 128, 256]
const images = await Promise.all(sizes.map(render))
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0)
header.writeUInt16LE(1, 2)
header.writeUInt16LE(images.length, 4)
const dir = Buffer.alloc(16 * images.length)
let offset = header.length + dir.length
images.forEach((img, i) => {
  const s = sizes[i]
  const o = i * 16
  dir.writeUInt8(s === 256 ? 0 : s, o)
  dir.writeUInt8(s === 256 ? 0 : s, o + 1)
  dir.writeUInt8(0, o + 2)
  dir.writeUInt8(0, o + 3)
  dir.writeUInt16LE(1, o + 4)
  dir.writeUInt16LE(32, o + 6)
  dir.writeUInt32LE(img.length, o + 8)
  dir.writeUInt32LE(offset, o + 12)
  offset += img.length
})
await writeFile(join(buildDir, 'icon.ico'), Buffer.concat([header, dir, ...images]))
console.log(`icons written to ${buildDir}: icon.png, icon-256.png, icon.ico (${sizes.join(',')})`)
