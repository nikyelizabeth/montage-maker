// Runs the native sampler tests (native/audio-service/test/sampler_test.cpp, DAW-D10 cp3b): voice vs golden vectors from the TS
// oracle, underrun counting, note scheduling, voice steal fade, ClipBuf wipe. Skipped when the program is not built.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const exe = path.join(process.cwd(), 'native', 'audio-service', 'build', 'Release', process.platform === 'win32' ? 'mm-sampler-test.exe' : 'mm-sampler-test')
const skip = fs.existsSync(exe) ? false : 'native sampler test program not built (npm run build:native)'

test('native sampler: golden vectors, underruns, scheduling, steal fade, wipe', { skip, timeout: 55000 }, () => {
  const r = spawnSync(exe, [], { encoding: 'utf8', timeout: 50000 })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['sampler golden', 'sampler underrun', 'sampler source', 'sampler steal', 'clipbuf wipe', 'sampler budget', 'sampler missing page', 'sampler offline feed', 'sampler discontinuity', 'sampler 64 voice long render'])assert.ok(out.includes(part), `ran: ${part}`)
})
