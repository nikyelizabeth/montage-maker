// Runs the native recording core tests (native/audio-service/test/rec_test.cpp, DAW-C2): gain clamp, configure rules, clip
// latch and peak, arm/monitor, ring overflow counted (never silent), device loss keeps the written audio, and two inputs
// recorded at once for 60 s, record-on-signal pre-roll window and native record-safe refusal, with a stalling writer thread at 3 block sizes. Skipped when the program has not been built
// (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-rec-test.exe' : 'mm-rec-test')
const skip = fs.existsSync(exe) ? false : 'native rec test program not built (npm run build:native)'

test('native recording core: all headless tests pass', { skip, timeout: 55000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /all rec tests passed/)
  for (const part of ['gain clamp', 'configure rules', 'two inputs for 60 s, block 480', 'ring overflow is counted', 'device lost mid-record', 'clip latch and peak',
    'punch in/out exact, block 64', 'punch in/out exact, block 4096', 'punch on block edges', 'pre-roll / count-in before zero',
    'loop recording takes, block 480', 'loop with punch inside', 'window rules',
    'record-on-signal keeps the attack with pre-roll, block 64', 'record-on-signal keeps the attack with pre-roll, block 4096', 'record-on-signal edges'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
