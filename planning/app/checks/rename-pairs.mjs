// check: oneoff owner=rename-pairs retire-after=never
// UX-rename-baseline-signoff-b CP1: HEAD baseline vs current qa:ui shot pairs for the 1366x768@100 rows.
// Writes planning/reports/fidelity/rename-pairs/<row>-before.png (git HEAD blob) and <row>-after.png (current shot),
// and prints the changed-pixel bounding box per row. Run from the repo root: node planning/app/checks/rename-pairs.mjs
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { decodePng, diffImages } from '../../../scripts/qa-ui/png.mjs'

const PAGES = ['video', 'combined', 'convert', 'split', 'jobs', 'home', 'dialog-command-search', 'profile', 'player']
const THEMES = ['hc', 'light', 'mirage']
const SCALE = '1366x768@100'
const rows = []
for (const p of PAGES) for (const t of THEMES) rows.push(`${p}-${t}-${SCALE}`)
// combined-mirage was already refreshed and committed in fa137640: not part of this pair set.
const todo = rows.filter((r) => r !== `combined-mirage-${SCALE}`)

const outDir = join('planning', 'reports', 'fidelity', 'rename-pairs')
mkdirSync(outDir, { recursive: true })

for (const row of todo) {
  const before = execFileSync('git', ['show', `HEAD:test/ui/baselines/${row}.png`], { maxBuffer: 64 * 1024 * 1024 })
  const afterSrc = join('planning', 'app', 'shots', 'qa-ui', `${row}.png`)
  if (!existsSync(afterSrc)) {
    console.log(`${row}\tMISSING current shot ${afterSrc}`)
    continue
  }
  const beforePath = join(outDir, `${row}-before.png`)
  const afterPath = join(outDir, `${row}-after.png`)
  writeFileSync(beforePath, before)
  copyFileSync(afterSrc, afterPath)
  const a = decodePng(before)
  const b = decodePng(readFileSync(afterSrc))
  const d = diffImages(a, b, 8)
  if (d.sizeMismatch) {
    console.log(`${row}\tSIZE MISMATCH ${a.width}x${a.height} vs ${b.width}x${b.height}`)
  } else if (!d.bbox) {
    console.log(`${row}\tno changed pixels`)
  } else {
    const { x0, y0, x1, y1 } = d.bbox
    // chrome band = top 74 px (menu row, page pill, title label, Ctrl K/Lock, undo/redo, AI); body = the rest
    // status bar = bottom 24 px (y >= 744): file/studio name label; middle = the page body
    let chrome = 0, middle = 0, status = 0
    for (let i = 0; i < a.width * a.height; i++) {
      const o = i * 4
      if (Math.abs(a.data[o] - b.data[o]) > 8 || Math.abs(a.data[o + 1] - b.data[o + 1]) > 8 || Math.abs(a.data[o + 2] - b.data[o + 2]) > 8) {
        const y = Math.floor(i / a.width)
        if (y < 74) chrome++
        else if (y >= 744) status++
        else middle++
      }
    }
    console.log(`${row}\tdiff ${d.differing}px (${(d.ratio * 100).toFixed(2)}%)\tbbox ${x0},${y0}-${x1},${y1}\tchrome(y<74) ${chrome}\tmiddle ${middle}\tstatus(y>=744) ${status}`)
  }
}
