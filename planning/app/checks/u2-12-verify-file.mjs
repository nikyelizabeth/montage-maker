// check: oneoff owner=u2-12-verify-file retire-after=never
import { readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
const f = join(tmpdir(), 'mm-c', 'u2-projects', 'u2-test.montage.json')
const s = statSync(f)
const txt = readFileSync(f, 'utf8')
const orig = readFileSync('planning/spikes/tm/f1.montage.json', 'utf8')
let up = false
try { await fetch('http://127.0.0.1:9333/json', { signal: AbortSignal.timeout(2000) }); up = true } catch {}
console.log(JSON.stringify({ mtime: s.mtimeMs, size: s.size, differsFromOriginal: txt !== orig, mentions3x3: /"(cols|columns)":\s*3|3x3|3×3/.test(txt), appStillUp: up }))
