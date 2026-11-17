// R12a-G3-CLAP-native checkpoint 2: runs mm-clap-host-test.exe (native/audio-service/test/clap_host_test.cpp), which hosts
// the test-only CLAP fixture in the real mm-plugin-host.exe (trusted containment and RH-2 LPAC): gain 0.5 bit-exact,
// latency 64 for PDC, state byte-exact round trip, refused foreign state, crash -> bypass -> restart with the last state;
// parameter id 7 at exact sample offsets, CLAP-dialect notes and MIDI-dialect CLAP_EVENT_MIDI at exact offsets; the gui
// extension (embedded fixed-size child window) through the editor protocol (shown without focus); shared / grouped /
// individual group hosts mixing CLAP with the VST3 stub gain under paced real time; a CLAP crashing in process inside a
// group is the only one blamed. Skipped (with the reason) off Windows or when the native build has no CLAP SDK.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const release = path.join(build, 'Release')
const exe = path.join(release, 'mm-clap-host-test.exe')
const stub = path.join(release, 'clap-stubs', 'MirageStubClapGAIN.clap')
const pcrash = path.join(release, 'clap-stubs', 'MirageStubClapPCRASH.clap')
const vst3 = [
  path.join(build, 'mm_host_stub_gain_artefacts', 'Release', 'VST3', 'MirageStubGain.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_gain_artefacts', 'VST3', 'MirageStubGain.vst3'),
].find((p) => fs.existsSync(p))
const skip = process.platform !== 'win32' ? 'Windows-only host'
  : !fs.existsSync(exe) || !fs.existsSync(stub) || !fs.existsSync(pcrash) ? 'CLAP host test not built (npm run build:native with artifacts/clap-sdk)'
    : !vst3 ? 'VST3 stub gain not built (npm run build:native)' : false

test('CLAP unit in the real plugin host: gain, latency, state, events, editor, group modes, crash isolation', { skip, timeout: 180000 }, () => {
  const r = spawnSync(exe, [stub, vst3!, pcrash], { encoding: 'utf8', timeout: 175000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['sandboxed (LPAC)', 'parameter id 7', 'CLAP-dialect instrument', 'MIDI-dialect instrument', 'editor: CLAP gui',
    'modes: shared', 'paced wet blocks', 'CLAP crash in a group', 'after the first crash', 'recovered'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
