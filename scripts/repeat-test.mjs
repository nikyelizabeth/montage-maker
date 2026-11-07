// Usage: node scripts/repeat-test.mjs <test file> [runs] [outDir] [name-pattern]
// Runs one test file sequentially N times; on failure keeps full output, exit code and signal.
import { spawnSync } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const file = process.argv[2]
const runs = Number(process.argv[3] ?? 30)
const out = process.argv[4] ?? path.join(process.env.TEMP ?? '.', 'mm-repeat')
mkdirSync(out, { recursive: true })
let failed = 0
for (let i = 1; i <= runs; i++) {
  const pattern = process.argv[5] ? [`--test-name-pattern=${process.argv[5]}`] : []
  const r = spawnSync(process.execPath, ['--import', './test/ts-hooks.mjs', '--test', '--test-reporter=tap', ...pattern, file], { encoding: 'utf8' })
  const ok = r.status === 0
  if (!ok) {
    failed++
    const f = path.join(out, `fail-${i}.log`)
    writeFileSync(f, `status=${r.status} signal=${r.signal} error=${r.error ?? ''}\n--- stdout\n${r.stdout}\n--- stderr\n${r.stderr}\n`)
    console.log(`run ${i}: FAIL status=${r.status} signal=${r.signal} -> ${f}`)
  } else console.log(`run ${i}: ok`)
}
console.log(`${runs - failed}/${runs} passed`)
process.exit(failed ? 1 : 0)
