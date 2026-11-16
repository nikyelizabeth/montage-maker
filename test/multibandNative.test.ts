// Multiband compressor (native type 16, native/audio-service/src/Multiband.h): runs the native dsp test program and shows
// its multiband section (flat crossover sum, band isolation, band/output gain, block-size independence, look-ahead latency and
// PDC, no allocation) as diagnostics, so the measured values next to their tolerances are in the test log.
// Skipped (with the reason) when the native test program has not been built (`npm run build:native`).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-dsp-test.exe' : 'mm-dsp-test')
const skip = fs.existsSync(exe) ? false : 'native dsp test program not built (npm run build:native)'

test('native multiband compressor: fixtures within tolerance', { skip, timeout: 55000 }, (t) => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  const lines = out.split(/\r?\n/)
  const start = lines.findIndex((l) => l === 'multiband compressor')
  assert.ok(start >= 0, 'multiband section ran')
  for (const line of lines.slice(start)) {
    if (line.length > 0 && line !== 'multiband compressor' && !line.startsWith('  ')) break
    t.diagnostic(line.trim())
  }
  const failed = lines.filter((l) => /FAIL/.test(l) && /multiband/i.test(l))
  assert.deepEqual(failed, [], out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
})
