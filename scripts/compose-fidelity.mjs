// npm run fidelity:compose -- <board.png> <app.png> <out.png>
// Side-by-side for planning/reports/fidelity/: board (left) and real app shot (right), both scaled to the same height.
import sharp from 'sharp'

const [board, app, out] = process.argv.slice(2)
if (!board || !app || !out) throw new Error('usage: fidelity:compose -- <board.png> <app.png> <out.png>')
const H = 900
const scale = async (f) => sharp(f).resize({ height: H }).png().toBuffer({ resolveWithObject: true })
const a = await scale(board)
const b = await scale(app)
const gap = 16
await sharp({ create: { width: a.info.width + gap + b.info.width, height: H, channels: 3, background: '#000000' } })
  .composite([{ input: a.data, left: 0, top: 0 }, { input: b.data, left: a.info.width + gap, top: 0 }])
  .png()
  .toFile(out)
console.log(`wrote ${out} (${a.info.width + gap + b.info.width}x${H})`)
