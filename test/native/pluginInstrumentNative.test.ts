// DAW-E3b cp2: a hosted VST3 instrument as an instrument track's source (native/audio-service/test/plugin_instrument_test.cpp).
// The test-only Mirage Stub Instrument (0.25 while a note is held) runs in the real mm-plugin-host.exe; MIDI goes through the
// real mmmidi::Handoff -> SourceHost -> PluginInstrumentSource -> HandoffClient; the engine renders the track stereo. Checks:
// note-on at offset k of block b sounds from sample k of block b+1 (one block latency), note-off likewise, both channels;
// MIDI over the region cap dropped and counted; host killed -> silence, crash, restart, bypassed until re-enabled; no host
// published -> silence. Skipped (with the reason) off Windows or when `npm run build:native` has not built the programs.
//
// DAW-E3e: the LIVE audible path of an instrument track through the REAL audio service (captured output). The app's order:
// setGraph -> instrumentPrepare -> instrumentActivate -> midiStatus clock -> midiBatch at clock + lead -> transport play
// atSample = clock + lead. Built-in synth and the hosted stub instrument (0.25 while a note is held, slot -1), on the manual
// null clock and on the paced (real-time) null clock the app's devices behave like.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'

const build = path.join(process.cwd(), 'native', 'audio-service', 'build')
const exe = path.join(build, 'Release', 'mm-plugin-instrument-test.exe')
const host = path.join(build, 'Release', 'mm-plugin-host.exe')
const inst = [
  path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3'),
  path.join(process.cwd(), 'native', 'audio-service', 'build-ninja', 'mm_host_stub_inst_artefacts', 'VST3', 'MirageStubInstrument.vst3'),
].find((p) => fs.existsSync(p))
const skipEngine = process.platform !== 'win32' ? 'Windows only'
  : !fs.existsSync(exe) || !fs.existsSync(host) ? 'plugin instrument test programs not built (npm run build:native)'
  : !inst ? 'test stub instrument VST3 not built (npm run build:native)' : false

test('native plugin instrument: stub VST3 instrument as a track source, sample-exact MIDI, crash -> silence -> restart', { skip: skipEngine, timeout: 120000 }, () => {
  const r = spawnSync(exe, [inst!], { encoding: 'utf8', timeout: 115000, windowsHide: true })
  const out = `${r.stdout ?? ''}${r.stderr ?? ''}`
  console.log(out)
  assert.equal(r.status, 0, out)
  assert.match(out, /ALL PASSED/)
  for (const part of ['no host published', 'note-on / note-off', 'MIDI cap', 'host killed'])
    assert.ok(out.includes(part), `ran: ${part}`)
})

const instStub = path.join(build, 'mm_host_stub_inst_artefacts', 'Release', 'VST3', 'MirageStubInstrument.vst3')
const instBinary = path.join(instStub, 'Contents', 'x86_64-win', 'MirageStubInstrument.vst3')
const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = process.platform !== 'win32' ? 'Windows only'
  : !opts ? 'native binary not built (npm run build:native)'
  : !fs.existsSync(instBinary) || !fs.existsSync(path.join(build, 'Release', 'mm-plugin-host.exe')) ? 'plugin host or stub instrument not built (npm run build:native)' : false

const req = async (svc: AudioService, r: Record<string, unknown>): Promise<Record<string, unknown>> => {
  const x = await svc.request(r as never)
  assert.ok(x.ok, `${String(r['type'])}: ${x.ok ? '' : x.error}`)
  return (x.ok ? x.result : {}) as Record<string, unknown>
}
const note = (sample: number, on: boolean, eventId: number) => ({ sample, track: 1, eventId, kind: on ? 'noteOn' : 'noteOff', channel: 0, number: 60, value: on ? 100 : 0 })
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface Run { peak: number; first: number; hash: string; status: Record<string, unknown>; midi: Record<string, unknown>; clock: number }
async function livePeak(svc: AudioService, plugin: boolean, paced: boolean, eventId: number): Promise<Run> {
  await req(svc, { type: 'instrumentPrepare', tracks: [{ id: 'a', track: 1, ...(plugin ? { plugin: true } : {}) }] })
  await req(svc, { type: 'instrumentActivate' })
  const clock = Number((await req(svc, { type: 'midiStatus' }))['clock'])
  const base = clock + 960 // the app's 20 ms lead
  await req(svc, { type: 'midiBatch', events: [note(base, true, eventId), note(base + 9600, false, eventId + 1)] })
  await req(svc, { type: 'transport', action: 'play', atSample: base })
  await req(svc, { type: 'captureStart', frames: 12800 })
  if (paced) await sleep(500)
  else for (let i = 0; i < 50; i++) await req(svc, { type: 'advanceNull', frames: 256 })
  const cap = await req(svc, { type: 'captureRead' })
  const status = await req(svc, { type: 'instrumentStatus' })
  const midi = await req(svc, { type: 'midiStatus' })
  await req(svc, { type: 'transport', action: 'stop' })
  await req(svc, { type: 'instrumentRetire' })
  return { peak: Number(cap['peak']), first: Number(cap['firstNonZeroLeft']), hash: String(cap['floatHash']), status, midi, clock }
}

// Same FNV-1a over the float bits (L, R per frame) as the service's captureRead.
function floatHash(frames: number, value: (i: number) => number): string {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer)
  let h = 1469598103934665603n
  const mask = (1n << 64n) - 1n
  for (let i = 0; i < frames; i++) {
    f[0] = value(i)
    for (let c = 0; c < 2; c++) h = ((h ^ BigInt(u[0]!)) * 1099511628211n) & mask
  }
  return h.toString(16) // juce::String::toHexString (int64) prints the unsigned bits, no padding
}

async function session(paced: boolean): Promise<{ synth: Run; plugin: Run }> {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const events: Record<string, unknown>[] = []
  svc.addEventListener((e) => { if (e.name === 'pluginSlot') events.push(e.data as Record<string, unknown>) })
  try {
    assert.equal(await svc.ensureStarted(), true)
    await req(svc, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: !paced })
    await req(svc, { type: 'setGraph', graph: { master: 1, tracks: [{ id: 'a', gain: 1, pan: 0, clips: [] }] } })
    if (paced) await sleep(200)
    const synth = await livePeak(svc, false, paced, 1)
    const st = fs.statSync(instBinary)
    await req(svc, { type: 'pluginSlotAdd', track: 'a', slot: -1, path: instStub, uid: '-', trusted: true, container: '', memoryLimitMb: 1024,
      protectedProfile: false, size: st.size, mtimeMs: Math.round(st.mtimeMs), bypass: false, mix: 1 })
    for (let i = 0; i < 400 && !events.some((e) => e['state'] === 'ready'); i++) {
      if (!paced) await req(svc, { type: 'advanceNull', frames: 256 })
      await sleep(25)
    }
    assert.ok(events.some((e) => e['state'] === 'ready'), `instrument slot ready: ${JSON.stringify(events)}`)
    const plugin = await livePeak(svc, true, paced, 11)
    return { synth, plugin }
  } finally {
    await svc.stop()
  }
}

test('DAW-E3e live instrument audible: manual null clock (built-in synth + hosted stub instrument)', { skip, timeout: 90000 }, async () => {
  const r = await session(false)
  console.log('MANUAL', JSON.stringify(r))
  assert.ok(r.synth.peak > 0.001, `built-in synth sounds live (peak ${r.synth.peak})`)
  assert.equal(r.plugin.status['sourceFailure'], 'none')
  // capture starts at the clock the note was scheduled from; note-on at +960 sounds one block (256) later, note-off at +10560
  // likewise: exactly 0.25 on both channels from 1216 to 10816, silence elsewhere
  assert.equal(r.plugin.first, 960 + 256, 'the stub answers one block after the note')
  assert.equal(r.plugin.hash, floatHash(12800, (i) => (i >= 1216 && i < 10816 ? 0.25 : 0)), 'live output = 0.25 exactly while the note is held (+1 block)')
})

// The regression: on a running clock, blocks render between instrumentPrepare (graph + sources published) and
// instrumentActivate (host published). Before DAW-E3e the sources latched ClockMismatch against the unset span there, so every
// later note was refused (routed 0, consumed 2, silent). Now they stay dormant (counted) until the first span.
test('DAW-E3e live instrument audible: paced (real-time) null clock (built-in synth + hosted stub instrument)', { skip, timeout: 90000 }, async () => {
  const r = await session(true)
  console.log('PACED', JSON.stringify(r))
  for (const [name, run] of [['synth', r.synth], ['plugin', r.plugin]] as const) {
    assert.equal(run.status['routed'], 2, `${name}: note on + off routed to the source`)
    assert.equal(run.status['sourceFailure'], 'none', `${name}: no source failure (was clockMismatch)`)
  }
  assert.ok(r.synth.peak > 0.001, `built-in synth sounds live (peak ${r.synth.peak})`)
  assert.equal(r.plugin.peak, 0.25, `hosted stub instrument sounds live at its exact level (peak ${r.plugin.peak})`)
  const link = r.plugin.status['plugin'] as Record<string, number>
  assert.equal(link.sources, 1); assert.equal(link.connected, 1)
  assert.ok(link.blocks > 0, 'the source sent blocks to the host')
  assert.equal(link.droppedEvents, 0)
})
