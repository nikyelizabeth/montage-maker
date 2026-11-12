// Runs the native service <-> plugin-host block exchange tests (native/audio-service/test/plugin_handoff_test.cpp, DAW-E3;
// no JUCE, no device, simulated host): stub gain effect offline and real-time, late block -> bypass with the same latency,
// crash injection + restart with a new region generation, output sanitising, odd-sized blocks, no allocation in process(),
// instrument dry path + MIDI cap, lockstep failure on a dead host, and a threaded host.
// Skipped (with the reason) when the native test program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-plugin-handoff-test.exe' : 'mm-plugin-handoff-test')
const skip = fs.existsSync(exe) ? false : 'native plugin handoff test program not built (npm run build:native)'

test('native plugin handoff: all headless tests pass', { skip, timeout: 55000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['stub gain effect', 'late host block', 'crash injection', 'sanitised', 'never allocates', 'instrument', 'offline lockstep', 'threaded host', 'layout validation'])
    assert.ok(out.includes(part), `ran: ${part}`)
  console.log(out)
})
