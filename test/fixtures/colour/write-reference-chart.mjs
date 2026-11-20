// Generates test/fixtures/colour/reference-chart.png from patches.json (COLOUR-parity).
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const sharp = require('sharp')
const dir = path.dirname(fileURLToPath(import.meta.url))
const spec = JSON.parse(readFileSync(path.join(dir, 'patches.json'), 'utf8'))
const { width: W, height: H, patchW, patchH, cols, patches } = spec
const rgba = Buffer.alloc(W * H * 4, 255)
for (let i = 0; i < patches.length; i++) {
  const [r, g, b] = patches[i]
  const col = i % cols
  const row = (i / cols) | 0
  const x0 = col * patchW
  const y0 = row * patchH
  for (let y = 0; y < patchH; y++) {
    for (let x = 0; x < patchW; x++) {
      const o = ((y0 + y) * W + (x0 + x)) * 4
      rgba[o] = r
      rgba[o + 1] = g
      rgba[o + 2] = b
      rgba[o + 3] = 255
    }
  }
}
const out = path.join(dir, 'reference-chart.png')
await sharp(rgba, { raw: { width: W, height: H, channels: 4 } }).png().toFile(out)
writeFileSync(path.join(dir, 'reference-chart.meta.json'), JSON.stringify({ ...spec, file: 'reference-chart.png', bytes: rgba.length }, null, 2))
console.log('wrote', out, `${W}x${H}`)
