// check: oneoff owner=baseline-refresh-apply retire-after=never
// UX-baseline-refresh-after-ui-batch: copy ONLY the approved rows from the reviewed qa:ui shots into test/ui/baselines.
// Approved = failing visual rows in planning/app/shots/qa-ui/results.json minus rows matching a regex in
// planning/reports/fidelity/baseline-refresh/excluded.txt (one regex per line, '#' comments). The approved list is written
// to approved.txt next to it. Rows not approved stay at HEAD. Usage (repo root): node planning/app/checks/baseline-refresh-apply.mjs
import { copyFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const dir = 'planning/reports/fidelity/baseline-refresh'
const ex = readFileSync(join(dir, 'excluded.txt'), 'utf8').split(/\r?\n/).map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => new RegExp(l))
const fails = JSON.parse(readFileSync('planning/app/shots/qa-ui/results.json', 'utf8')).filter((r) => r.stage === 'visual' && r.status === 'fail').map((r) => r.id)
const list = fails.filter((id) => !ex.some((re) => re.test(id)))
writeFileSync(join(dir, 'approved.txt'), list.join('\n') + '\n')
let n = 0
for (const row of list) {
  const src = join('planning', 'app', 'shots', 'qa-ui', `${row}.png`)
  const dst = join('test', 'ui', 'baselines', `${row}.png`)
  if (!existsSync(src) || !existsSync(dst)) { console.log(`SKIP ${row} (shot or baseline missing)`); continue }
  copyFileSync(src, dst)
  n++
}
console.log(`baseline-refresh-apply: ${fails.length} failing rows, ${fails.length - list.length} excluded, ${n} of ${list.length} copied`)
