import test from 'node:test'
import assert from 'node:assert/strict'
import { RetrospectiveMidiHost, type RetroMidiHostDeps, type RetroTransport } from '../src/main/retrospectiveMidiHost'
import { registerRetroMidiIpc, validateRetroMidiRequest, RETRO_MIDI_CHANNEL } from '../src/main/retrospectiveMidiIpc'
import { RETRO_READ_PAGE, type RetroWirePacket } from '../src/shared/music/retrospectiveMidiWire'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { TempoMap } from '../src/shared/music/timebase'
import { PLAYER_INVOKE, VIEW_INVOKE, mayInvoke } from '../src/main/windows'
import { COMMANDS, commandById, commandState } from '../src/shared/commands'
import { searchCommands } from '../src/shared/commandSearch'
import { commandCatalogue } from '../src/shared/automation/commandMeta'
import { RETRO_CAPTURE_COMMAND } from '../src/shared/music/retrospectiveMidi'

const SR = 48000
const NOW = 700e9

/** Fake audio service with the native history semantics (overwrite-oldest, non-destructive paged reads, clear = floor). */
class FakeService {
  status = 'ready'
  protocolVersion = 40
  pid = 1
  calls: string[] = []
  inputs = new Map<string, { on: boolean; floor: number; packets: RetroWirePacket[] }>()
  clock = { valid: true, sample: 30_000_000, hostTimeNs: NOW, sampleRate: SR, outputLatencySamples: 0, nowHostNs: NOW + 1e6 }
  constructor(ids: string[]) { for (const id of ids) this.inputs.set(id, { on: false, floor: 0, packets: [] }) }
  play(id: string, hostNs: number, data: number[]): void {
    const s = this.inputs.get(id)!
    if (s.on) s.packets.push({ seq: s.packets.length, data, deviceTimeSeconds: 5, receivedDeviceTimeSeconds: 5, receivedHostNs: hostNs })
  }
  restart(): void { this.pid++; for (const s of this.inputs.values()) { s.on = false; s.floor = 0; s.packets = [] } }
  async request(raw: never): Promise<{ ok: true; result: unknown } | { ok: false; error: string }> {
    const req = raw as { type: string; deviceId: string; on?: boolean; since?: number }
    this.calls.push(req.type)
    if (req.type === 'midiClock') return { ok: true, result: this.clock }
    const s = this.inputs.get(req.deviceId)
    if (!s) return { ok: false, error: 'MIDI input is not selected or has no retained stream' }
    if (req.type === 'midiRetroSet') { s.on = req.on!; s.floor = s.packets.length }
    if (req.type === 'midiRetroClear') s.floor = s.packets.length
    let packets: RetroWirePacket[] = [], next = s.floor
    if (req.type === 'midiRetroRead') {
      const from = Math.max(req.since!, s.floor)
      packets = s.packets.slice(from, from + RETRO_READ_PAGE); next = from + packets.length
    }
    return { ok: true, result: { enabled: s.on, packets, next, end: s.packets.length, oldest: s.floor, skipped: 0, collisions: 0, capacity: 8192, nowHostNs: this.clock.nowHostNs } }
  }
}

const section = (): MusicSection => ({ ...emptyMusicSection(SR), tracks: [{ id: 'keys', type: 'midi', name: 'Keys' }, { id: 'pad', type: 'instrument', name: 'Pad' }, { id: 'vox', type: 'audio', name: 'Vox' }] as unknown as MusicSection['tracks'] })

function fixture(over: Partial<RetroMidiHostDeps> = {}) {
  const svc = new FakeService(['in-1'])
  const env = { armed: [] as string[], pass: 1, transport: null as RetroTransport | null, unlocked: true, section: section() as MusicSection | null, inputs: ['in-1'] as unknown[], timers: 0 }
  let n = 0
  const host = new RetrospectiveMidiHost({
    enabled: () => true,
    service: () => svc,
    passId: () => env.pass,
    transport: () => env.transport,
    section: () => env.section,
    inputs: () => env.inputs,
    armed: () => env.armed,
    unlocked: () => env.unlocked,
    newId: () => `clip${++n}`,
    timer: { set: () => { env.timers++; return env.timers }, clear: () => { env.timers-- } },
    ...over
  })
  return { svc, env, host }
}
const ms = (x: number) => x * 1e6
const phrase = (svc: FakeService, base: number) => {
  svc.play('in-1', base, [0x90, 60, 100]); svc.play('in-1', base + ms(300), [0x80, 60, 0])
  svc.play('in-1', base + ms(400), [0x90, 64, 90]); svc.play('in-1', base + ms(700), [0x80, 64, 0])
}

test('routes follow select and arm; only MIDI/instrument tracks with a selected input; nothing routed = history off and no polling', async () => {
  const { svc, env, host } = fixture()
  assert.equal((await host.state([])).reason, 'Select a MIDI or instrument track')
  assert.equal(svc.inputs.get('in-1')!.on, false)
  await host.state(['vox']) // an audio track never gets a history
  assert.equal(host.liveFeed, null)
  const st = await host.state(['keys'])
  assert.equal(st.track, 'keys'); assert.equal(svc.inputs.get('in-1')!.on, true); assert.equal(env.timers, 1)
  assert.deepEqual(host.liveFeed!.rings.ring('keys') !== undefined, true)
  await host.state([]) // deselect: off again
  assert.equal(svc.inputs.get('in-1')!.on, false); assert.equal(host.liveFeed, null); assert.equal(env.timers, 0)
  env.armed = ['pad'] // an armed track keeps history on without a selection
  assert.equal((await host.state([])).track, 'pad'); assert.equal(svc.inputs.get('in-1')!.on, true)
  env.inputs = [] // no MIDI input chosen
  assert.equal((await host.state([])).reason, 'Choose a MIDI input in Settings'); assert.equal(svc.inputs.get('in-1')!.on, false)
})

test('video-only / not enabled / service not running: the host never asks the service anything', async () => {
  const off = fixture({ enabled: () => false })
  await off.host.state(['keys']); assert.deepEqual(off.svc.calls, [])
  const none = fixture({ service: () => null })
  assert.equal((await none.host.state(['keys'])).reason, 'The audio engine is not ready')
  const video = fixture(); video.env.section = null
  await video.host.state(['keys']); assert.deepEqual(video.svc.calls, [])
})

test('stopped capture places the newest phrase at the playhead as one "Capture MIDI" batch; repeat and empty refusals', async () => {
  const { svc, host } = fixture()
  assert.equal((await host.capture(0)).ok, false)
  await host.state(['keys'])
  const empty = await host.capture(0)
  assert.equal(empty.ok, false); assert.match((empty as { error: string }).error, /Nothing to capture/)
  phrase(svc, NOW - ms(9000)) // an earlier phrase
  phrase(svc, NOW - ms(3000))
  const st = await host.state(['keys'])
  assert.equal(st.ready, true); assert.equal(st.notes, true)
  const r = await host.capture(96_000)
  assert.ok(r.ok, r.ok ? '' : r.error)
  if (!r.ok) return
  assert.equal(r.trackId, 'keys'); assert.equal(r.notes, 2)
  const cmd = r.command as unknown as { op: string; label: string; commands: { op: string; command: { op: string; clip: { trackId: string; start: number; notes: { pitch: number }[] } } }[] }
  assert.equal(cmd.op, 'batch'); assert.equal(cmd.label, 'Capture MIDI'); assert.equal(cmd.commands.length, 1)
  assert.equal(cmd.commands[0].command.op, 'putClip')
  assert.equal(cmd.commands[0].command.clip.trackId, 'keys')
  assert.deepEqual(cmd.commands[0].command.clip.notes.map(n => n.pitch), [60, 64])
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  assert.equal(tempo.ticksToSamples((cmd.commands[0].command.clip as unknown as { startTick: number }).startTick), 96_000) // at the playhead
  // Capturing never changes the history: the same phrase can be captured again with another placement.
  assert.equal((await host.state(['keys'])).notes, true)
  const again = await host.capture(0)
  assert.equal(again.ok, true)
  assert.equal((await host.capture(-1 as number)).ok, false)
})

test('rolling capture keeps the performed position from the transport mapping', async () => {
  const { svc, env, host } = fixture()
  // Transport: timeline sample 480000 was current at host NOW (output sample 30_000_000).
  env.transport = { playing: true, samplePosition: 480_000, hostTimeNs: NOW, sampleRate: SR }
  await host.state(['keys'])
  phrase(svc, NOW - ms(1000)) // one second before NOW -> timeline 432000
  const r = await host.capture(0)
  assert.ok(r.ok, r.ok ? '' : r.error)
  if (!r.ok) return
  const clip = (r.command as { commands: { command: { clip: { startTick: number } } }[] }).commands[0].command.clip
  const tempo = new TempoMap({ tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, SR)
  assert.equal(tempo.ticksToSamples(clip.startTick), 480_000 - SR) // one second before the transport report
})

test('locate (pass bump), play/stop and loop wrap clear the history; native history stays on', async () => {
  const { svc, env, host } = fixture()
  await host.state(['keys'])
  phrase(svc, NOW - ms(2000))
  await host.state(['keys'])
  assert.equal(host.liveFeed!.rings.ring('keys')!.length, 4)
  env.pass++ // locate
  await host.state(['keys'])
  assert.equal(host.liveFeed!.rings.ring('keys')!.length, 0)
  assert.equal(svc.inputs.get('in-1')!.on, true)
  assert.ok(svc.calls.includes('midiRetroClear'))
  // Loop wrap: same pass, the transport position jumps back against the output clock.
  env.pass++; env.transport = { playing: true, samplePosition: 480_000, hostTimeNs: NOW, sampleRate: SR }
  await host.state(['keys'])
  phrase(svc, NOW - ms(900))
  await host.state(['keys'])
  assert.equal(host.liveFeed!.rings.ring('keys')!.length, 4)
  env.transport = { playing: true, samplePosition: 0, hostTimeNs: NOW, sampleRate: SR }
  await host.state(['keys'])
  assert.equal(host.liveFeed!.rings.ring('keys')!.length, 0)
})

test('lock disposes synchronously: RAM rings are empty before the lock continues; selection is forgotten', async () => {
  const { svc, env, host } = fixture()
  await host.state(['keys'])
  phrase(svc, NOW - ms(2000))
  await host.state(['keys'])
  const rings = host.liveFeed!.rings
  assert.equal(rings.ring('keys')!.length, 4)
  const off = host.disposeNow()
  assert.equal(rings.trackCount, 0) // synchronous, before any await
  assert.equal(host.liveFeed, null); assert.equal(env.timers, 0)
  await off
  assert.equal(svc.inputs.get('in-1')!.on, false)
  env.unlocked = false
  const st = await host.state([])
  assert.equal(st.ready, false); assert.equal(host.liveFeed, null)
  assert.equal((await host.capture(0)).ok, false)
})

test('a service restart re-routes: the new process gets its history switched on again', async () => {
  const { svc, env, host } = fixture()
  await host.state(['keys'])
  assert.equal(svc.inputs.get('in-1')!.on, true)
  svc.restart(); env.pass++
  assert.equal(svc.inputs.get('in-1')!.on, false)
  await host.state(['keys'])
  assert.equal(svc.inputs.get('in-1')!.on, true)
  phrase(svc, NOW - ms(2000))
  assert.equal((await host.state(['keys'])).notes, true)
  svc.status = 'restarting'
  assert.equal((await host.state(['keys'])).reason, 'The audio engine is not ready')
})

test('music.captureMidi: one registry command, found by Ctrl K in Music, hidden in Video, closed to automation', () => {
  const c = commandById(RETRO_CAPTURE_COMMAND.id)!
  assert.ok(c); assert.equal(c.label, RETRO_CAPTURE_COMMAND.label)
  assert.equal(COMMANDS.filter(x => x.id === 'music.captureMidi').length, 1)
  const base = { locked: false, projectLocked: false, projectProtected: false, projectEncrypted: false, windowsOpen: false, workspace: 'montage', musicStudio: true, capabilities: { assistant: false, aiModels: false } }
  assert.ok(searchCommands('Capture MIDI', { ...base, studio: 'music' }, 'win32').some(h => h.id === 'music.captureMidi'))
  assert.equal(commandState(c, { ...base, studio: 'video' }).visible, false)
  assert.equal(commandState(c, { ...base, studio: 'music', audioEngineReady: false }).why, 'The audio engine is not ready')
  assert.equal(commandState(c, { ...base, studio: 'music', projectLocked: true }).enabled, false)
  assert.equal(commandCatalogue().find(m => m.id === 'music.captureMidi')!.exposed, false)
})

test('midi:retro is editor-only', () => {
  assert.equal(mayInvoke('editor', RETRO_MIDI_CHANNEL), true)
  for (const role of ['workspace', 'monitor', 'player', 'worker', undefined] as const) assert.equal(mayInvoke(role as never, RETRO_MIDI_CHANNEL), false, String(role))
  assert.equal(VIEW_INVOKE.has(RETRO_MIDI_CHANNEL), false); assert.equal(PLAYER_INVOKE.has(RETRO_MIDI_CHANNEL), false)
})

test('midi:retro IPC: strict requests, capture returns one command, refusals pass through', async () => {
  const bad: unknown[] = [null, [], { action: 'state' }, { action: 'state', trackIds: ['a b'] }, { action: 'state', trackIds: new Array(9).fill('a') },
    { action: 'capture', trackIds: [], atSample: -1 }, { action: 'capture', trackIds: [], atSample: 1, path: 'x' }, { action: 'captured', trackId: 'k', mark: 1 }, { action: 'nope' }]
  for (const b of bad) assert.equal(validateRetroMidiRequest(b).ok, false, JSON.stringify(b))
  const { svc, host } = fixture()
  let fn: ((e: unknown, raw: unknown) => Promise<unknown>) | null = null
  registerRetroMidiIpc((ch, f) => { assert.equal(ch, RETRO_MIDI_CHANNEL); fn = f as typeof fn }, { enabled: () => true, host: () => host })
  const call = (raw: unknown) => fn!(null, raw) as Promise<{ ok: boolean; error?: string; capture?: { notes: number; trackId: string } }>
  assert.equal((await call({ action: 'state', trackIds: ['keys'] })).ok, true)
  const none = await call({ action: 'capture', trackIds: ['keys'], atSample: 0 })
  assert.equal(none.ok, false); assert.match(none.error!, /Nothing to capture/)
  phrase(svc, NOW - ms(2000))
  const r = await call({ action: 'capture', trackIds: ['keys'], atSample: 0 })
  assert.equal(r.ok, true); assert.equal(r.capture!.trackId, 'keys'); assert.equal(r.capture!.notes, 2)
  assert.equal((await call({ action: 'capture', trackIds: ['pad'], atSample: 0 })).ok, false) // another track has no history yet
  const offRef: { fn: ((e: unknown, raw: unknown) => Promise<unknown>) | null } = { fn: null }
  registerRetroMidiIpc((_ch, f) => { offRef.fn = f as typeof offRef.fn }, { enabled: () => false, host: () => host })
  assert.deepEqual(await offRef.fn!(null, { action: 'state', trackIds: [] }), { ok: false, error: 'Capture MIDI is not available.' })
})
