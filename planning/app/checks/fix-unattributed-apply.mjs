// check: oneoff owner=fix-unattributed-apply retire-after=never
// FIX-qa-ui-unattributed-baseline-rows: copy ONLY this task's decided rows from the latest qa:ui shots into test/ui/baselines.
// Rows: the 12 video-* and 12 player-* pr rows (+ music-mirage-1366x768@100 with --music). Any other row is never touched.
// Usage (repo root): node planning/app/checks/fix-unattributed-apply.mjs [--music]
import { copyFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'

const themes = ['mirage', 'light', 'hc']
const combos = ['1366x768@100', '1366x768@150', '1920x1080@100', '1920x1080@150']
const rows = ['video', 'player'].flatMap((s) => themes.flatMap((t) => combos.map((c) => `${s}-${t}-${c}`)))
if (process.argv.includes('--music')) rows.push('music-mirage-1366x768@100')
let n = 0
for (const row of rows) {
  const src = join('planning', 'app', 'shots', 'qa-ui', `${row}.png`)
  const dst = join('test', 'ui', 'baselines', `${row}.png`)
  if (!existsSync(src) || !existsSync(dst)) { console.log(`SKIP ${row} (shot or baseline missing)`); continue }
  copyFileSync(src, dst)
  n++
}
console.log(`fix-unattributed-apply: ${n} of ${rows.length} rows copied`)
