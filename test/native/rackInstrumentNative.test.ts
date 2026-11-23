// MX-racksc cp1/cp2: instrument rack over two real hosted stub instruments (native/audio-service/test/rack_instrument_test.cpp).
// Key split, per-layer gain (macro fold re-published 0 / 0.5 / 1), voice cap 1, unrouted key. Skipped (with the reason) off
// Windows or when `npm run build:native` has not built the programs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-rack-instrument-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const inst = [
  path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_inst_artefacts', 'VST3', 'MirageStubInstrument.vst3'),
].find((p) => fs.existsSync(p))
const skip = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'rack instrument test program not built (npm run build:native)'
  : !inst ? 'test stub instrument VST3 not built (npm run build:native)' : false

test('native rack: key split, macro-folded layer gain, voice cap, unrouted key over two hosted instruments', { skip, timeout: 120000 }, () => {
  const r = spawnSync(exe, [inst!], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['key split', 'macro fold', 'voice cap 1', 'outside every zone']) assert.ok(out.includes(part), `ran: ${part}`)
})
