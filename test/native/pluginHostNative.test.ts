// DAW-E3: real plugin-host child process (native/audio-service/test/plugin_host_test.cpp): the test-only Mirage Stub Gain
// VST3 (gain 0.5) hosted by mm-plugin-host.exe through the RH-2 launcher, trusted containment and sandboxed (LPAC, staged
// copy); real-time output = 0.5 x previous block; host killed mid-run -> callback keeps running on the dry line, crash
// detected, host restarted with a new region, blamed plugin stays bypassed until re-enabled; offline lockstep bit-exact and
// failing on a dead host; 5.1 refused by a stereo plugin; missing plugin; restart guard. Sandboxed (LPAC, DAW-E3c): the host
// gets the registryRead capability (the loader's SxS activation context reads HKLM SideBySide), the plugin loads and the
// same real-time + crash test runs inside the container; launcher refuses unlisted/duplicate/non-LPAC capabilities, and
// with registryRead a user-profile file, HKCU Run, registry writes and sockets stay refused (threat model 5.3).
// Skipped (with the reason) off Windows or when `npm run build:native` has not built the programs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-host-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const stub = [
  path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_gain_artefacts', 'VST3', 'MirageStubGain.vst3'),
].find((p) => fs.existsSync(p))
// DAW-E3b: test-only stub instrument (0.25 while a note is held, sample-exact at the MIDI offsets)
const inst = [
  path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_inst_artefacts', 'VST3', 'MirageStubInstrument.vst3'),
].find((p) => fs.existsSync(p))
const skip = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'plugin host programs not built (npm run build:native)'
  : !stub || !inst ? 'test stub VST3s not built (npm run build:native)' : false

test('native plugin host: real child process hosts the stub VST3, crash -> bypass -> restart', { skip, timeout: 120000 }, () => {
  const r = spawnSync(exe, [stub!, inst!], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['restart guard', 'instrument (kind i)', 'refusals', 'offline lockstep', 'real host, trusted containment', 'LPAC + registryRead',
    'sandboxed (LPAC) launch', 'real host, sandboxed (LPAC)'])
    assert.ok(out.includes(part), `ran: ${part}`)
  assert.ok(!out.includes('KNOWN-LIMIT'), 'sandboxed plugin load is no longer a known limit')
})
