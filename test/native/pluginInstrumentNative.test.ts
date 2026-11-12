// DAW-E3b cp2: a hosted VST3 instrument as an instrument track's source (native/audio-service/test/plugin_instrument_test.cpp).
// The test-only Mirage Stub Instrument (0.25 while a note is held) runs in the real mm-plugin-host.exe; MIDI goes through the
// real mmmidi::Handoff -> SourceHost -> PluginInstrumentSource -> HandoffClient; the engine renders the track stereo. Checks:
// note-on at offset k of block b sounds from sample k of block b+1 (one block latency), note-off likewise, both channels;
// MIDI over the region cap dropped and counted; host killed -> silence, crash, restart, bypassed until re-enabled; no host
// published -> silence. Skipped (with the reason) off Windows or when `npm run build:native` has not built the programs.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-instrument-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const inst = [
  path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_inst_artefacts', 'VST3', 'MirageStubInstrument.vst3'),
].find((p) => fs.existsSync(p))
const skip = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'plugin instrument test programs not built (npm run build:native)'
  : !inst ? 'test stub instrument VST3 not built (npm run build:native)' : false

test('native plugin instrument: stub VST3 instrument as a track source, sample-exact MIDI, crash -> silence -> restart', { skip, timeout: 120000 }, () => {
  const r = spawnSync(exe, [inst!], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['no host published', 'note-on / note-off', 'MIDI cap', 'host killed'])
    assert.ok(out.includes(part), `ran: ${part}`)
})
