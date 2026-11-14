// check: oneoff owner=ai-s2b-07-scores retire-after=never
// S2b: print the dumped cosine scores (unfiled item vs each folder centroid), sorted by best score.
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const rows = JSON.parse(readFileSync(join(tmpdir(), 'mm-s2b-scores.json'), 'utf8'))
const lines = rows
  .map((r) => ({ name: r.name, s: Object.fromEntries(r.scores) }))
  .sort((a, b) => Math.max(...Object.values(b.s)) - Math.max(...Object.values(a.s)))
  .map((r) => `${String(r.name).padEnd(34)} ${Object.entries(r.s).map(([k, v]) => `${k}=${v.toFixed(3)}`).join('  ')}`)
console.log('rows: ' + rows.length)
console.log(lines.join('\n'))
