import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { MidiCaptureHost, type MidiCaptureHostDeps } from '../src/main/midiCaptureHost'
import { hasMidiFlusher, flushMidiBeforeRevocation } from '../src/main/midiLockFlush'
import { recoverMidiJournal } from '../src/main/midiRecordingStore'
import type { AudioService, EngineStatus } from '../src/main/audioService'
import type { AudioReply } from '../src/shared/audioProtocol'

const inputId = 'host-capture-input', domain = 'cd'.repeat(16)
class Port {
  status: EngineStatus = 'ready'; protocolVersion = 7; pid = 10; capturing = false; starts = 0
  addReadyListener() { return () => {} }
  async request(req: Parameters<AudioService['request']>[0]): Promise<AudioReply> {
    let result: Record<string, unknown> = {}
    if (req.type === 'midiInputState') result = { streams: [{ id: inputId, name: 'Fixture', selected: true, open: true, capturing: this.capturing, interrupted: false, pending: false, accepted: 0, unsupported: 0, refused: 0 }] }
    else if (req.type === 'midiClock') result = { valid: true, sample: 100, hostTimeNs: 1e9, nowHostNs: 1e9, sampleRate: 48000, outputLatencySamples: 0 }
    else if (req.type === 'midiInputCapture') { this.capturing = req.on; if (req.on) this.starts++ }
    else if (req.type === 'midiInputLease') result = { leaseId: 0, packets: [], capturing: this.capturing, pending: false, interrupted: false, accepted: 0, unsupported: 0, refused: 0, timing: 0 }
    else throw new Error('Unexpected request: ' + req.type)
    return { type: 'reply', id: 1, ok: true, result }
  }
}
async function fixture(run: (f: { host: MidiCaptureHost; port: Port; env: { pass: number; transport: 'stopped' | 'playing'; generation: number; epoch: number; unlocked: boolean; midi: boolean; token: string; serviceCalls: number }; root: string }) => Promise<void>) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-midi-host-'))
  const port = new Port(), key = Buffer.alloc(32, 9)
  const env = { pass: 1, transport: 'playing' as 'stopped' | 'playing', generation: 3, epoch: 1, unlocked: true, midi: true, token: 'host-project-token', serviceCalls: 0 }
  let n = 0
  const deps: MidiCaptureHostDeps = {
    service: () => { env.serviceCalls++; return port },
    engine: { get passId() { return env.pass } },
    transport: () => env.transport, projectGeneration: () => env.generation, projectToken: () => env.token,
    unlocked: () => env.unlocked, lockEpoch: () => env.epoch,
    scope: () => ({ protected: true, domain, key: () => (env.unlocked ? key : null) }),
    hasMidiTrack: () => env.midi,
    plan: ids => ({ sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, projectStartSample: 0, routes: ids.map(trackId => ({ inputId, trackId })) }),
    journalRoot: root, newId: () => (++n).toString(16).padStart(32, '0')
  }
  const host = new MidiCaptureHost(deps)
  try { await run({ host, port, env, root }) }
  finally { await host.dispose(); key.fill(0); await rm(root, { recursive: true, force: true }) }
}

test('host records a take, registers the lock flusher before start and unregisters after stop', async () => fixture(async f => {
  f.host.arm(['keys'])
  assert.equal(hasMidiFlusher(), false)
  await f.host.start()
  assert.equal(hasMidiFlusher(), true); assert.equal(f.host.state.capture.phase, 'capturing')
  const s = await f.host.stop()
  assert.equal(s.capture.phase, 'finished'); assert.equal(hasMidiFlusher(), false)
  const r = await recoverMidiJournal(f.root, s.capture.journalId!, { protected: true, domain, key: () => Buffer.alloc(32, 9) })
  assert.equal(r.complete, true); assert.equal(r.context?.projectGeneration, 3)
}))

test('video-only project never touches the audio service', async () => fixture(async f => {
  f.env.midi = false
  assert.throws(() => f.host.arm(['keys']))
  await assert.rejects(f.host.start())
  assert.equal(f.env.serviceCalls, 0)
}))

test('refuses start when stopped, locked, or a second take; refuses arm during a take', async () => fixture(async f => {
  f.host.arm(['keys'])
  f.env.transport = 'stopped'; await assert.rejects(f.host.start(), /playback/)
  f.env.transport = 'playing'; f.env.unlocked = false; await assert.rejects(f.host.start(), /locked/)
  f.env.unlocked = true
  await f.host.start()
  await assert.rejects(f.host.start(), /already in progress/)
  assert.throws(() => f.host.arm([]), /during a take/)
  await f.host.stop()
}))

test('a pass change (loop/locate) fails the take closed and releases the flusher', async () => fixture(async f => {
  f.host.arm(['keys']); await f.host.start()
  f.env.pass++
  await assert.rejects(f.host.stop())
  assert.equal(hasMidiFlusher(), false); assert.equal(f.host.state.capture.phase, 'retained'); assert.equal(f.host.state.capture.interrupted, true)
}))

test('project generation, lock epoch and disarm each revoke authority', async () => {
  for (const change of [(e: { generation: number }) => { e.generation++ }, (e: { epoch: number }) => { e.epoch++ }, (_e: unknown, h: MidiCaptureHost) => { h.disarm(['keys']) }]) {
    await fixture(async f => {
      f.host.arm(['keys']); await f.host.start()
      change(f.env, f.host)
      await assert.rejects(f.host.stop())
      assert.equal(f.host.state.capture.phase, 'retained'); assert.equal(hasMidiFlusher(), false)
    })
  }
})

test('intentional lock flush finishes the take through the registered flusher', async () => fixture(async f => {
  f.host.arm(['keys']); await f.host.start()
  assert.equal(await flushMidiBeforeRevocation(), 'flushed')
  assert.equal(f.host.state.capture.phase, 'finished')
  const r = await recoverMidiJournal(f.root, f.host.state.capture.journalId!, { protected: true, domain, key: () => Buffer.alloc(32, 9) })
  assert.equal(r.complete, true)
  await f.host.dispose(); assert.equal(hasMidiFlusher(), false)
}))

test('dispose mid-take stops native inputs and is idempotent', async () => fixture(async f => {
  f.host.arm(['keys']); await f.host.start()
  await f.host.dispose(); await f.host.dispose()
  assert.equal(f.port.capturing, false); assert.equal(hasMidiFlusher(), false)
  assert.throws(() => f.host.arm(['keys']))
}))

test('project change mid-take closes the take, unregisters the flusher, clears arming and keeps the host usable', async () => fixture(async f => {
  f.host.arm(['keys']); await f.host.start()
  assert.equal(hasMidiFlusher(), true)
  await f.host.resetForProjectChange()
  assert.equal(f.port.capturing, false); assert.equal(hasMidiFlusher(), false)
  assert.deepEqual(f.host.state.armed, []); assert.equal(f.host.state.capture.phase === 'capturing', false)
  f.host.arm(['keys']); await f.host.start(); await f.host.stop() // still usable for the next project
}))

test('after a restart a finished unplaced take is listed, placed once without the old generation, then hidden', async () => fixture(async f => {
  const { MidiRecordingJournal } = await import('../src/main/midiRecordingStore')
  const jid = 'ab'.repeat(16), key = Buffer.alloc(32, 9)
  const scope = { protected: true as const, domain, key: () => key }
  const j = await MidiRecordingJournal.create(f.root, jid, scope, { formatVersion: 1, projectToken: f.env.token, sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, outputStartSample: 1000, projectStartSample: 48000, projectGeneration: 77, routes: [{ inputId, trackId: 'keys' }] })
  await j.append({ type: 'packets', packets: [{ sample: 5800, inputId, bytes: [0x90, 60, 100] }, { sample: 10600, inputId, bytes: [0x80, 60, 0] }] })
  await j.append({ type: 'end', outputSample: 25000, reason: 'stop' })
  await j.close()
  assert.deepEqual((await f.host.listUnplaced()).map(t => t.id), [jid])
  f.env.token = 'another-project'; assert.deepEqual(await f.host.listUnplaced(), []); f.env.token = 'host-project-token'
  assert.equal((await f.host.placeRecovered('not-an-id', new Set(['keys']))).ok, false)
  assert.equal((await f.host.placeRecovered(jid, new Set())).ok, false) // track gone: refused and kept
  const p = await f.host.placeRecovered(jid, new Set(['keys']))
  assert.equal(p.ok, true)
  assert.equal((await f.host.placeRecovered(jid, new Set(['keys']))).ok, false)
  await f.host.resetForProjectChange()
  assert.deepEqual(await f.host.listUnplaced(), [])
  assert.equal((await recoverMidiJournal(f.root, jid, scope)).complete, true)
}))

test('lock epoch change between start() and the first packet fails closed', async () => fixture(async f => {
  f.host.arm(['keys']); await f.host.start()
  f.env.epoch++ // sign-out/lock/unlock before any packet arrived
  await assert.rejects(f.host.stop())
  assert.equal(f.host.state.capture.phase, 'retained'); assert.equal(f.host.state.capture.durablePackets, 0)
  assert.equal(hasMidiFlusher(), false); assert.equal(f.port.capturing, false)
}))

test('placeLastTake refuses with no take or while capturing; an empty take is kept and not placed', async () => fixture(async f => {
  assert.equal((await f.host.placeLastTake(new Set(['keys']))).ok, false)
  f.host.arm(['keys'])
  await f.host.start()
  assert.equal((await f.host.placeLastTake(new Set(['keys']))).ok, false)
  const s = await f.host.stop()
  assert.equal((await f.host.placeLastTake(new Set(['keys']))).ok, false)
  await recoverMidiJournal(f.root, s.capture.journalId!, { protected: true, domain, key: () => Buffer.alloc(32, 9) }) // journal still on disk
}))

// FIX-1.6.7-test-gaps item 4: the placed marker (not only the in-memory set) guards replay.
test('a take placed once is never re-placed by id after the in-memory set is cleared, even if the user deleted its clip', async () => fixture(async f => {
  const { MidiRecordingJournal } = await import('../src/main/midiRecordingStore')
  const jid = 'ab'.repeat(16), key = Buffer.alloc(32, 9)
  const scope = { protected: true as const, domain, key: () => key }
  const j = await MidiRecordingJournal.create(f.root, jid, scope, { formatVersion: 1, projectToken: f.env.token, sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, outputStartSample: 1000, projectStartSample: 48000, projectGeneration: 77, routes: [{ inputId, trackId: 'keys' }] })
  await j.append({ type: 'packets', packets: [{ sample: 5800, inputId, bytes: [0x90, 60, 100] }, { sample: 10600, inputId, bytes: [0x80, 60, 0] }] })
  await j.append({ type: 'end', outputSample: 25000, reason: 'stop' })
  await j.close()
  assert.equal((await f.host.placeRecovered(jid, new Set(['keys']))).ok, true)
  await f.host.resetForProjectChange() // forgets the in-memory placed set; the user later deletes the clip
  assert.equal((await f.host.placeRecovered(jid, new Set(['keys']))).ok, false, 'marker must refuse a second placement')
  assert.deepEqual(await f.host.listUnplaced(), [])
  const { readdir } = await import('node:fs/promises')
  assert.ok((await readdir(f.root)).includes(jid + '.placed'), 'placed marker survives')
  assert.equal((await recoverMidiJournal(f.root, jid, scope)).complete, true)
}))
