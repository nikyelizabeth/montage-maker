// check: regression owner=qaui-ab retire-after=never
// A/B proof for pure refactors (ARCH-navigation-store): are the qa:ui shots of two builds the same?
// node planning/app/checks/qaui-ab.mjs save <dir>     copies planning/app/shots/qa-ui/*.png + results.json to <dir>
// node planning/app/checks/qaui-ab.mjs compare <dir>  pixel-diffs the current shots against <dir> (qa:ui tolerance) and
//                                                     compares the failing visual rows; prints one line per changed shot.
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
const { decodePng, diffImages } = await import(pathToFileURL(path.resolve('scripts/qa-ui/png.mjs')))
const [mode, dir] = process.argv.slice(2)
const src = 'planning/app/shots/qa-ui'
if (!dir || (mode !== 'save' && mode !== 'compare')) throw new Error('usage: qaui-ab.mjs save|compare <dir>')
const pngs = readdirSync(src).filter((f) => f.endsWith('.png'))
if (mode === 'save') {
  mkdirSync(dir, { recursive: true })
  for (const f of [...pngs, 'results.json']) copyFileSync(path.join(src, f), path.join(dir, f))
  console.log(`saved ${pngs.length} shots + results.json to ${dir}`)
} else {
  let same = 0
  const changed = []
  for (const f of pngs) {
    const other = path.join(dir, f)
    if (!existsSync(other)) { changed.push(`${f}: missing in ${dir}`); continue }
    const d = diffImages(decodePng(readFileSync(other)), decodePng(readFileSync(path.join(src, f))))
    if (d.sizeMismatch || d.differing > 0) changed.push(`${f}: ${d.sizeMismatch ? 'size mismatch' : `${d.differing} px bbox ${d.bbox.x0},${d.bbox.y0}-${d.bbox.x1},${d.bbox.y1}`}`)
    else same++
  }
  const fails = (j) => {
    const rows = Array.isArray(j) ? j : (j.rows ?? j.checks ?? j.results ?? [])
    return new Set(rows.filter((r) => r.status === 'fail').map((r) => r.check ?? r.id ?? r.name))
  }
  const a = fails(JSON.parse(readFileSync(path.join(dir, 'results.json'), 'utf8')))
  const b = fails(JSON.parse(readFileSync(path.join(src, 'results.json'), 'utf8')))
  const onlyA = [...a].filter((x) => !b.has(x))
  const onlyB = [...b].filter((x) => !a.has(x))
  for (const c of changed) console.log(`changed ${c}`)
  console.log(`shots: ${pngs.length} compared, ${same} pixel-identical, ${changed.length} changed`)
  console.log(`failing rows: saved ${a.size}, current ${b.size}; only in saved: ${onlyA.join(', ') || 'none'}; only in current: ${onlyB.join(', ') || 'none'}`)
}
