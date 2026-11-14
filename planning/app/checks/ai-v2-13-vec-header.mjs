// check: oneoff owner=ai-v2-13-vec-header retire-after=never
// V2: is the protected folder's vec file ciphertext? Reads only the isolated test data folder (under %TEMP%\mm-c).
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createHash } from 'node:crypto'

const dir = join(tmpdir(), 'mm-c', 'fresh-20261103-023918', 'library')
const out = {}
for (const f of readdirSync(dir).filter((n) => /^vec-.*\.bin$/.test(n))) {
  const b = readFileSync(join(dir, f))
  const head = b.subarray(0, 8)
  // Shannon entropy of the bytes after the header (ciphertext is close to 8 bits/byte).
  const counts = new Array(256).fill(0)
  for (const x of b.subarray(32)) counts[x]++
  const n = b.length - 32
  let h = 0
  for (const c of counts) if (c) h -= (c / n) * Math.log2(c / n)
  out[f] = {
    size: statSync(join(dir, f)).size,
    head: head.toString('latin1').replace(/[^\x20-\x7e]/g, '.'),
    hasMMVEC: b.includes('MMVEC'),
    startsMMENC2: b.subarray(0, 6).toString('latin1') === 'MMENC2',
    entropyBitsPerByte: Number(h.toFixed(3)),
    sha8: createHash('sha256').update(b).digest('hex').slice(0, 8)
  }
}
console.log(JSON.stringify(out, null, 1))
