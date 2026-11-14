// check: oneoff owner=baseline-pixel-diff retire-after=never
// Pixel diff of every uncommitted test/ui/baselines/*.png against its HEAD version (qa:ui tolerance 8).
// Tells which rewritten baselines really changed after `npm run qa:ui -- --update-baselines` (byte changes alone are not changes).
// Run: node planning/app/checks/baseline-pixel-diff.mjs   Prints one line per file: changed|same, differing pixels, bbox.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const { decodePng, diffImages } = await import(pathToFileURL(path.resolve('scripts/qa-ui/png.mjs')))
const git = (args) => execFileSync('git', args, { maxBuffer: 1 << 28 })
const files = git(['status', '--porcelain', '--', 'test/ui/baselines']).toString().split('\n').filter((l) => l.startsWith(' M')).map((l) => l.slice(3).trim())
let changed = 0
for (const f of files) {
  const d = diffImages(decodePng(git(['show', `HEAD:${f}`])), decodePng(readFileSync(f)))
  const real = d.sizeMismatch || d.differing > 0
  if (real) changed++
  console.log(`${real ? 'changed' : 'same   '} ${path.basename(f)} ${d.differing} px${d.bbox ? ` bbox ${d.bbox.x0},${d.bbox.y0}-${d.bbox.x1},${d.bbox.y1}` : ''}`)
}
console.log(`${files.length} rewritten, ${changed} changed in pixels, ${files.length - changed} same`)
