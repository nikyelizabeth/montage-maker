// Runs the native monitoring/cue/talkback tests (native/audio-service/test/monitor_mix_test.cpp, MX-2). Skipped when the
// program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-monitor-mix-test.exe' : 'mm-monitor-mix-test')
const skip = fs.existsSync(exe) ? false : 'native monitor mix test program not built (npm run build:native)'

test('native monitor mix: monitoring, cue mixes, talkback, limiter, latency', { skip, timeout: 30000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 25000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /all monitor mix tests passed/)
  for (const part of ['monitoring is off until chosen', 'pre/post fader', 'talkback momentary', 'hearing-protection limiter', 'latency reporting', 'no allocation on the audio thread', 'speaker stage (map, trim, delay, bass management)', 'monitor section on song playback'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
