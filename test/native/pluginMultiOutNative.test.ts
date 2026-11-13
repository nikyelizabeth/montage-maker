// DAW-G2 cp1: a multi-output hosted VST3 instrument routes each output bus to its own track (native/audio-service/test/
// plugin_multiout_test.cpp). The test-only Mirage Stub MultiOut (buses Main/Kick/Snare = 0.125/0.25/0.5 while a note is
// held) runs in the real mm-plugin-host.exe with a 6-channel instrument slot; track a plays bus 0, tracks k and s play buses
// 1 and 2 through PluginInstrumentBusSource taps. Checks: host enabled 3 buses; every bus sample-exact on its own track
// (each alone and all together), with graph workers too, offline lockstep exact; a single-bus instrument in a 6-channel slot
// keeps its main bus and the taps stay silent. Skipped (with the reason) off Windows or before `npm run build:native`.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-multiout-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const multi = path.join(build, 'mm_host_stub_multi_artefacts', 'Release', 'VST3', 'MirageStubMultiOut.vst3')
const inst = path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3')
const lat = path.join(build, 'mm_host_stub_latency_artefacts', 'Release', 'VST3', 'MirageStubLatency.vst3')
const skip = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'multi-output test program not built (npm run build:native)'
  : !fs.existsSync(multi) || !fs.existsSync(inst) || !fs.existsSync(lat) ? 'test stub plugins not built (npm run build:native)' : false

// cp3: plus PDC — a 512-sample latency stub on one linked channel only; every bus still lines up at the master.
test('native multi-output instrument: each output bus on its own track, sample-exact, workers, lockstep, PDC, fallback', { skip, timeout: 180000 }, () => {
  const r = spawnSync(exe, [multi, inst, lat], { encoding: 'utf8', timeout: 175000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['host enabled outputs: 3', 'bus 1 only', 'bus 2 only', '2 graph workers', 'offline lockstep', 'PDC: 512-sample latency', 'isolation mode', 'single-bus instrument'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
