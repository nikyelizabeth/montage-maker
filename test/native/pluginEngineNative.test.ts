// DAW-E3a2 cp2: a hosted plugin insert in the real-time engine (native/audio-service/test/plugin_engine_test.cpp). The real
// mm-plugin-host.exe child hosts the test-only Mirage Stub Gain VST3 (gain 0.5) on track "a" of an engine driven by a paced
// thread (no device): output = 0.5 x input delayed by the slot latency (2 x blockFrames, also with split callbacks), the
// other track unaffected while the host is killed and restarted, forced bypass until re-enabled, dry/wet and user bypass,
// no allocation in render(). Skipped (with the reason) off Windows or when `npm run build:native` has not built the programs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-engine-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const stub = [
  path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_gain_artefacts', 'VST3', 'MirageStubGain.vst3'),
].find((p) => fs.existsSync(p))
// DAW-E6-2: pure 512-sample delay reporting 512 (offline/live PDC parity)
const latStub = [
  path.join(build, 'mm_host_stub_latency_artefacts', 'Release', 'VST3', 'MirageStubLatency.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_latency_artefacts', 'VST3', 'MirageStubLatency.vst3'),
].find((p) => fs.existsSync(p))
const skip = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'plugin engine test not built (npm run build:native)'
  : !stub ? 'test stub VST3 not built (npm run build:native)' : false

test('native plugin insert in the engine: stub gain on a track, crash -> dry line, other track unaffected', { skip, timeout: 120000 }, () => {
  const r = spawnSync(exe, latStub ? [stub!, latStub] : [stub!], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  assert.ok(out.includes('callbacks of one handoff block') && out.includes('callbacks split 100/156'), 'both cases ran')
  assert.ok(!latStub || out.includes('PDC parity'), 'PDC parity case ran')
})
