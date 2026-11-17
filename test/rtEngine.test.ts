// Runs the native real-time core tests (native/audio-service/test/rt_test.cpp, no JUCE, no device, fixed clock):
// block-size independence, sample-accurate start/stop/locate, graph swap crossfade, queue stress and parameter flood,
// whole-graph rejection, overrun/late counters, and "no allocation in render". Skipped (with the reason) when the
// native test program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-rt-test.exe' : 'mm-rt-test')
const skip = fs.existsSync(exe) ? false : 'native rt test program not built (npm run build:native)'

// Longer wall budget: the RT program now runs several interleaved perf-benchmark trials per worker count,
// and a loaded machine (two lanes building natively) can push past the old 50 s spawn kill while asserts still pass.
// Generous limits: under two-lane load the multicore/perf sections were killed at 110 s even though every assertion passed.
test('native real-time core: all headless tests pass', { skip, timeout: 250000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 240000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['block-size independence', 'sample-accurate', 'graph swap continuity', 'queue stress and flood', 'malformed graph rejected whole', 'no allocation in render', 'clock snapshot'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
