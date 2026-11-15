// Runs the native built-in processor tests (native/audio-service/test/dsp_test.cpp, DAW-C8; no JUCE, no device): EQ response,
// high/low pass slopes, compressor curve, limiter ceiling and latency, gate, delay and reverb tails, bypass and dry/wet,
// identical output for two runs and for 64/480/4096 frame blocks, and "no allocation in render" with every processor active.
// Skipped (with the reason) when the native test program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-dsp-test.exe' : 'mm-dsp-test')
const skip = fs.existsSync(exe) ? false : 'native dsp test program not built (npm run build:native)'

test('native processors: all headless tests pass', { skip, timeout: 55000 }, (t) => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  // the output hashes, CPU figures and failures stay visible in the test log (evidence for parity and budget reports)
  for (const line of out.split(/\r?\n/)) if (/hash|cpu|FAIL|BPM|RT60|flanger \d|silent tail:|residual|aliasing|auto gain|stereo width vectors|mismatch|chain latency|-frame blocks: sample peak|max error|IR \d:|IR change|^STRIP \|/i.test(line)) t.diagnostic(line.trim())
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['eq response', 'high/low pass', 'compressor curve', 'limiter ceiling and latency', 'gate', 'delay tail', 'reverb tail', 'insert chain', 'parametric eq', 'parametric eq cpu',
    'delay/reverb: appended params', 'limiter: +11 dB overload', 'delay tempo sync', 'reverb: decay time', 'chorus / flanger', 'engine: tempo map', 'saturation', 'utility', 'engine: saturation + utility', 'saturation / utility cpu',
    'convolution engine', 'built-in impulse responses', 'convolution reverb cpu', 'engine: convolution reverb', 'strip core'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
