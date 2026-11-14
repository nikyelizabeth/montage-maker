// check: oneoff owner=ai-s2c-07-scores retire-after=never
// S2c: print the dumped mean-centred cosine scores (unfiled item vs each folder centroid), sorted by best score, with the margin.
import { readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const rows = JSON.parse(readFileSync(join(tmpdir(), 'mm-s2c-scores.json'), 'utf8'))
const lines = rows
  .map((r) => ({ name: r.name, s: Object.fromEntries(r.scores) }))
  .sort((a, b) => Math.max(...Object.values(b.s)) - Math.max(...Object.values(a.s)))
  .map((r) => {
    const v = Object.values(r.s).sort((a, b) => b - a)
    return `${String(r.name).padEnd(34)} ${Object.entries(r.s).map(([k, x]) => `${k}=${x.toFixed(3)}`).join('  ')}  margin=${(v[0] - (v[1] ?? 0)).toFixed(3)}`
  })
console.log('rows: ' + rows.length)
console.log(lines.join('\n'))
