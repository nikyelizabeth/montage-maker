// DAW-GAP-MT1: runs the native loudness tests (native/audio-service/test/loudness_test.cpp; no JUCE, no device): EBU Tech 3341
// cases 1-5 (M/S/I +-0.1 LU, also 44.1/96/192 kHz), window lengths, Tech 3342 LRA cases 1-4 (+-1 LU), true peak (-0.4/+0.2 dB),
// and the master tap (bit-identical copy, no allocation on the audio thread, flood drops counted, concurrent drain).
// Skipped (with the reason) when the native test program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-loudness-test.exe' : 'mm-loudness-test')
const skip = fs.existsSync(exe) ? false : 'native loudness test program not built (npm run build:native)'

test('native loudness meter + master tap: all headless tests pass', { skip, timeout: 115000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 110000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['EBU Tech 3341', 'EBU Tech 3342', 'True peak', 'Tap:', 'Tap flood', 'Tap concurrency'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
