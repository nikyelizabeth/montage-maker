// R12b-surround-pan-wire cp2: runs the native surround panner kernel test (native/audio-service/test/surround_test.cpp):
// parity with test/fixtures/surround-pan-matrix.txt within 1e-6, the per-segment ramp, sanitising and no allocation.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-surround-test.exe' : 'mm-surround-test')
const skip = fs.existsSync(exe) ? false : 'native surround test program not built (npm run build:native)'

test('native surround panner: parity with the TS reference and the ramp tests pass', { skip, timeout: 30000 }, (t) => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 25000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  t.diagnostic(out.trim().split(/\r?\n/).slice(-8).join(' | '))
  assert.equal(r.status, 0, out)
  assert.match(out, /rows 24, worst error/)
  assert.match(out, /surround: all passed/)
})
