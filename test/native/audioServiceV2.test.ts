// REAL native service, protocol v2 + pipe security (ARCH-1). `npm run test:native` after `npm run build:native`; skipped when not built.
// Talks to the binary over its own pipe with a raw client so version negotiation, bad frames and the ACL can be tested directly.
import assert from 'node:assert/strict'
import { PROTOCOL_VERSION } from '../../src/shared/audioProtocol'
import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import net from 'node:net'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { FRAME_JSON, FrameReader, encodeFrame, encodeJson, parseJsonPayload, validateIncoming, validateRequest, validateTransportState } from '../../src/shared/audioProtocol'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { validateMidiDevices } from '../../src/shared/midiDevices'
import { parseMidiInputLease } from '../../src/shared/midiInputCapture'
import { parseMidiClockAnchor, midiInputSample } from '../../src/shared/midiClock'
import { MidiRecordingJournal, recoverMidiJournal, midiJournalPath } from '../../src/main/midiRecordingStore'
import { MidiRecordingCapture } from '../../src/main/midiRecordingCapture'
import { planMidiJournalReplay } from '../../src/main/midiRecordingReplay'
import { applyMusicCommand, emptyMusicSection } from '../../src/shared/music/model'
import { setDataDir, setSealer } from '../../src/main/platform'
import { APP_DOMAIN } from '../../src/main/keyring'
import { __resetForTests, __settled, getDataKey, initSecurity, isLocked, lock, setPrimary, setEncrypted, unlock } from '../../src/main/security'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('actual profile lock retains native-only MIDI but cannot seal it; service exit loses that unpersisted batch', { skip }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-native-midi-lock-audit-'))
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const capture = new MidiRecordingCapture(svc), id = randomBytes(16).toString('hex'), inputId = 'mm-test-midi-input'
  const replacement = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  let revoking: Promise<unknown> | undefined, lockedHook = false
  setDataDir(root)
  setSealer({ available: () => true, seal: text => Buffer.from('sealed:' + text), unseal: bytes => bytes.toString().slice(7) })
  __resetForTests()
  initSecurity({
    onChange: () => {}, onWipe: async () => {}, encryptAll: async () => {}, decryptAll: async () => {},
    beforeLock: () => {
      lockedHook = true
      assert.equal(isLocked(), true); assert.equal(getDataKey(), null)
      // Deliberately do not borrow the AUDIO writer exception for MIDI.
      revoking = capture.revoke()
    }
  })
  const scope = { protected: true as const, domain: APP_DOMAIN, key: getDataKey }
  const req = async (r: Parameters<AudioService['request']>[0]) => {
    const reply = await svc.request(r); assert.ok(reply.ok, reply.ok ? '' : reply.error)
    return reply.ok ? reply.result : {}
  }
  try {
    assert.equal((await setPrimary('', 'password', 'isolated MIDI lock audit')).ok, true)
    assert.equal((await setEncrypted('isolated MIDI lock audit', true)).ok, true)
    assert.ok(await svc.ensureStarted())
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: false }); await sleep(30)
    await req({ type: 'midiInputSelect', ids: [inputId] })
    await capture.start({
      current: () => !isLocked(),
      context: { formatVersion: 1, projectToken: 'private-lock-audit-context', projectGeneration: 1, sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, projectStartSample: 0, routes: [{ inputId, trackId: 'keys' }] },
      open: context => MidiRecordingJournal.create(root, id, scope, context)
    })
    // Invoke the real synchronous lock before returning the successful injection reply
    // to capture's polling queue. This removes timing dependence on its 40ms timer.
    const request = svc.request.bind(svc)
    svc.request = async r => {
      const reply = await request(r)
      if (r.type === 'midiInputInject' && reply.ok) lock()
      return reply
    }
    const messages = [[0x90, 61, 113], [0x80, 61, 23]]
    await req({ type: 'midiInputInject', deviceId: inputId, messages }); await revoking
    assert.ok(lockedHook); assert.equal(getDataKey(), null)
    assert.equal(capture.state.phase, 'retained'); assert.equal(capture.state.nativePending, true)
    assert.equal(capture.state.durablePackets, 0)
    const lease = parseMidiInputLease(await req({ type: 'midiInputLease', deviceId: inputId }))
    assert.ok(lease); assert.equal(lease.capturing, false)
    assert.deepEqual(lease.packets.map(p => p.data), messages)
    assert.deepEqual((await req({ type: 'midiInputLease', deviceId: inputId }))!.packets, lease.packets)
    assert.equal((await recoverMidiJournal(root, id, scope)).locked, true)
    await assert.rejects(capture.retryAcknowledgements(), /authority/)
    assert.equal((await unlock('primary', 'isolated MIDI lock audit')).ok, true)
    const recovered = await recoverMidiJournal(root, id, scope)
    assert.equal(recovered.packetCount, 0); assert.equal(recovered.interrupted, true)
    assert.ok(recovered.context); assert.equal(recovered.complete, false)
    // Destructive exit is ONLY a test of an isolated virtual input, never a
    // proposed production recovery policy. The journal cannot recover native RAM.
    await svc.stop(); assert.ok(await replacement.ensureStarted())
    assert.ok((await replacement.request({ type: 'midiInputSelect', ids: [inputId] })).ok)
    const reply = await replacement.request({ type: 'midiInputLease', deviceId: inputId })
    assert.ok(reply.ok)
    const afterExit = parseMidiInputLease(reply.result)
    assert.ok(afterExit); assert.equal(afterExit.packets.length, 0)
    assert.equal((await recoverMidiJournal(root, id, scope)).packetCount, 0)
    assert.equal(fs.readFileSync(midiJournalPath(root, id)).includes(Buffer.from('private-lock-audit-context')), false)
  } finally {
    await capture.dispose(); await svc.stop(); await replacement.stop(); await __settled(); __resetForTests(); setSealer(null)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase())
    assert.ok(path.basename(resolved).startsWith('mm-native-midi-lock-audit-'))
    fs.rmSync(resolved, { recursive: true, force: true })
  }
})

test('single-pass main capture controller uses actual native input and encrypted journal, then stops without restarting', { skip }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-native-midi-controller-'))
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000 })
  const capture = new MidiRecordingCapture(svc)
  const id = randomBytes(16).toString('hex'), key = randomBytes(32), domain = randomBytes(16).toString('hex')
  const scope = { protected: true as const, domain, key: () => key }, inputId = 'mm-test-midi-input'
  const req = async (r: Parameters<AudioService['request']>[0]) => { const reply = await svc.request(r); assert.ok(reply.ok, reply.ok ? '' : reply.error); return reply.ok ? reply.result : {} }
  try {
    assert.ok(await svc.ensureStarted())
    await req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: false }); await sleep(30)
    await req({ type: 'midiInputSelect', ids: [inputId] })
    await capture.start({
      current: () => true,
      context: { formatVersion: 1, projectToken: 'private-controller-native', projectGeneration: 4, sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, projectStartSample: 24000, routes: [{ inputId, trackId: 'keys' }] },
      open: context => MidiRecordingJournal.create(root, id, scope, context)
    })
    await req({ type: 'midiInputInject', deviceId: inputId, messages: [[0x90, 60, 100], [0xb0, 64, 127]] })
    await sleep(20)
    await req({ type: 'midiInputInject', deviceId: inputId, messages: [[0x80, 60, 20], [0xb0, 64, 0]] })
    const state = await capture.stop()
    assert.equal(state.phase, 'finished'); assert.equal(state.interrupted, false); assert.equal(state.durablePackets, 4)
    const recovered = await recoverMidiJournal(root, id, scope)
    assert.equal(recovered.packetCount, 4); assert.equal(recovered.complete, true); assert.equal(recovered.interrupted, false)
    const packets = recovered.records.flatMap(r => r.type === 'packets' ? r.packets : [])
    assert.deepEqual(packets.map(p => p.bytes), [[0x90, 60, 100], [0xb0, 64, 127], [0x80, 60, 20], [0xb0, 64, 0]])
    assert.ok(packets.every(p => p.sample >= recovered.context!.outputStartSample))
    const section = { ...emptyMusicSection(), tracks: [{ id: 'keys', type: 'instrument', name: 'Native replay', gainDb: 0, pan: 0, mute: false, solo: false }] }
    const plan = planMidiJournalReplay(recovered, { projectToken: 'private-controller-native', projectGeneration: 4, music: section }, () => 'native-replayed-clip')
    assert.ok(plan.ok); assert.equal(plan.clips, 1)
    const placed = applyMusicCommand(section, plan.command); assert.ok(placed.ok)
    assert.equal(placed.section.midi!.clips[0].notes[0].pitch, 60)
    assert.equal(placed.section.midi!.clips[0].events.some(event => event.type === 'cc' && event.number === 64), true)
    assert.equal((await req({ type: 'midiInputLease', deviceId: inputId }))!.leaseId, 0)
    await assert.rejects(capture.start({ current: () => true, context: recovered.context!, open: async () => { throw new Error('must not reopen') } }), /already owns/)
    assert.equal(fs.readFileSync(midiJournalPath(root, id)).includes(Buffer.from('private-controller-native')), false)
  } finally {
    await capture.dispose(); await svc.stop(); key.fill(0)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase()); assert.ok(path.basename(resolved).startsWith('mm-native-midi-controller-'))
    fs.rmSync(resolved, { recursive: true, force: true })
  }
})

test('real native leased timestamps persist encrypted before ack and recover exact MIDI packets', { skip }, async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-native-midi-journal-'))
  const s = await new Raw().start(['--test-hooks']), deviceId = 'mm-test-midi-input'
  const id = randomBytes(16).toString('hex'), domain = randomBytes(16).toString('hex'), key = randomBytes(32)
  const scope = { protected: true as const, domain, key: () => key }
  let journal: MidiRecordingJournal | undefined
  try {
    assert.ok((await s.hello(7)).ok)
    assert.ok((await s.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: false })).ok)
    await sleep(30)
    const origin = parseMidiClockAnchor((await s.req({ type: 'midiClock' })).result)
    assert.ok(origin?.valid)
    journal = await MidiRecordingJournal.create(root, id, scope, { formatVersion: 1, projectToken: 'lease-native-private-context', sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, outputStartSample: origin.sample, projectStartSample: 0, routes: [{ inputId: deviceId, trackId: 'keys' }] })
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [deviceId] })).ok)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0x90, 60, 100]] })).ok)
    await sleep(20)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0x80, 60, 30]] })).ok)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: false })).ok)
    const lease = parseMidiInputLease((await s.req({ type: 'midiInputLease', deviceId })).result)
    const clock = parseMidiClockAnchor((await s.req({ type: 'midiClock' })).result)
    assert.ok(lease && clock?.valid); assert.equal(lease.packets.length, 2)
    const packets = lease.packets.map(packet => {
      const sample = midiInputSample(packet, clock)
      assert.ok(sample !== null && sample >= origin.sample)
      return { sample, inputId: deviceId, bytes: packet.data }
    })
    await journal.append({ type: 'packets', packets, lease: { inputId: deviceId, id: lease.leaseId } })
    assert.deepEqual((await s.req({ type: 'midiInputLease', deviceId })).result!.packets, lease.packets, 'native retains unacknowledged durable batch')
    assert.ok((await s.req({ type: 'midiInputAck', deviceId, leaseId: lease.leaseId })).ok)
    await journal.append({ type: 'end', outputSample: Math.max(clock.sample, ...packets.map(p => p.sample)), reason: 'stop' }); await journal.close()
    const recovered = await recoverMidiJournal(root, id, scope)
    assert.equal(recovered.complete, true); assert.equal(recovered.interrupted, false); assert.equal(recovered.packetCount, 2)
    const record = recovered.records[1]; assert.ok(record.type === 'packets')
    assert.deepEqual(record.packets, packets); assert.equal(record.lease?.id, lease.leaseId)
    assert.equal((await s.req({ type: 'midiInputLease', deviceId })).result!.leaseId, 0)
    assert.equal(fs.readFileSync(midiJournalPath(root, id)).includes(Buffer.from('lease-native-private-context')), false)
  } finally {
    await journal?.close().catch(() => {}); await s.close(); key.fill(0)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase())
    assert.ok(path.basename(resolved).startsWith('mm-native-midi-journal-'))
    fs.rmSync(resolved, { recursive: true, force: true })
  }
})

test('MIDI input protocol7 retains a read until durable ack, retries safely and refuses mixed consumers', { skip }, async () => {
  const old = await new Raw().start(['--test-hooks'])
  try {
    assert.ok((await old.hello(6)).ok)
    const refusal = await old.req({ type: 'midiInputLease', deviceId: 'mm-test-midi-input' })
    assert.equal(refusal.ok, false)
    assert.match(String(refusal.error), /protocol 7/)
  } finally { await old.close() }
  const s = await new Raw().start(['--test-hooks'])
  const deviceId = 'mm-test-midi-input'
  try {
    assert.ok((await s.hello(7)).ok)
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [deviceId] })).ok)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok)
    const messages = Array.from({ length: 128 }, (_, i) => [0x90, i, 100])
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages })).ok)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0x80, 0, 0], [0x80, 1, 0]] })).ok)
    const first = (await s.req({ type: 'midiInputLease', deviceId })).result! as { leaseId: number; packets: { data: number[] }[]; pending: boolean }
    assert.equal(first.leaseId, 1); assert.equal(first.packets.length, 128)
    assert.deepEqual(first.packets.map(p => p.data), messages)
    assert.equal((await s.req({ type: 'midiInputPull', deviceId })).ok, false)
    assert.equal((await s.req({ type: 'midiInputAck', deviceId, leaseId: 2 })).ok, false)
    const retry = (await s.req({ type: 'midiInputLease', deviceId })).result!
    assert.equal(retry.leaseId, first.leaseId); assert.deepEqual(retry.packets, first.packets)
    assert.ok((await s.req({ type: 'midiInputAck', deviceId, leaseId: 1 })).ok)
    assert.ok((await s.req({ type: 'midiInputAck', deviceId, leaseId: 1 })).ok)
    const next = (await s.req({ type: 'midiInputLease', deviceId })).result!
    assert.equal(next.leaseId, 2)
    assert.deepEqual((next.packets as { data: number[] }[]).map(p => p.data), [[0x80, 0, 0], [0x80, 1, 0]])
    assert.ok((await s.req({ type: 'midiInputAck', deviceId, leaseId: 1 })).ok, 'old ack retry is harmless')
    assert.deepEqual((await s.req({ type: 'midiInputLease', deviceId })).result!.packets, next.packets)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: false })).ok)
    assert.equal((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok, false, 'pending data cannot be overwritten by a new take')
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [] })).ok)
    assert.deepEqual((await s.req({ type: 'midiInputLease', deviceId })).result!.packets, next.packets, 'port close retains the lease')
    assert.ok((await s.req({ type: 'midiInputAck', deviceId, leaseId: 2 })).ok)
    const drained = (await s.req({ type: 'midiInputLease', deviceId })).result!
    assert.equal(drained.leaseId, 0); assert.deepEqual(drained.packets, []); assert.equal(drained.pending, false)
  } finally { await s.close() }
})

test('MIDI output worker: explicit opaque route, exact bytes, cancellation acknowledgement and explicit reconnect', { skip }, async () => {
  const s = await new Raw().start(['--test-hooks'])
  const deviceId = 'mm-test-midi-output'
  type Stream = { handle: number; open: boolean; selected: boolean; panicGeneration: number; failed: boolean; refused: number }
  type Sent = { eventId: number; generation: number; bytes: number[]; panic: boolean }
  const state = async () => (await s.req({ type: 'midiOutputState' })).result! as { streams: Stream[]; generation: number }
  const read = async () => (await s.req({ type: 'midiOutputTestRead', deviceId })).result! as { streams: Stream[]; generation: number; events: Sent[]; held: boolean }
  async function until(check: () => Promise<boolean>) {
    for (let i = 0; i < 200; i++) { if (await check()) return; await sleep(5) }
    assert.fail('MIDI worker did not reach expected state')
  }
  try {
    assert.ok((await s.hello(6)).ok)
    assert.deepEqual((await state()).streams, [])
    assert.ok((await s.req({ type: 'midiOutputSelect', ids: [deviceId] })).ok)
    await until(async () => { const r = await state(); return r.streams[0]!.panicGeneration === r.generation })
    const initial = await read()
    assert.deepEqual(initial.events.map(e => e.bytes), Array.from({ length: 16 }, (_, ch) => [64, 123, 120].map(cc => [0xb0 | ch, cc, 0])).flat())
    const track = initial.streams[0]!.handle
    assert.ok((await s.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })).ok)
    assert.equal((await s.req({ type: 'midiClock' })).result!['valid'], false)
    const ev = (eventId: number, kind = 'noteOn', value = 100) => ({ sample: 0, track, eventId, kind, channel: 2, number: 60, value })
    assert.equal((await s.req({ type: 'midiBatch', events: [{ ...ev(99), track: 4095 }] })).ok, false)
    assert.ok((await s.req({ type: 'midiBatch', events: [ev(1), ev(2, 'program', 7), ev(3, 'pitchBend', 8193)] })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    assert.equal((await s.req({ type: 'midiClock' })).result!['valid'], true)
    const delivered: Sent[] = []
    await until(async () => { delivered.push(...(await read()).events); return delivered.filter(e => !e.panic).length === 3 })
    assert.deepEqual(delivered.filter(e => !e.panic).map(e => e.bytes), [[0x92, 60, 100], [0xc2, 7], [0xe2, 1, 64]])
    assert.ok((await s.req({ type: 'midiOutputTestHold', deviceId, on: true })).ok)
    assert.ok((await s.req({ type: 'midiBatch', events: [{ ...ev(4), sample: 256 }] })).ok)
    await s.req({ type: 'advanceNull', frames: 256 })
    await until(async () => (await read()).held)
    const cancel = await s.req({ type: 'midiCancel' })
    const generation = Number(cancel.result!['generation'])
    await until(async () => (await state()).streams[0]!.panicGeneration === generation)
    await s.req({ type: 'midiOutputTestHold', deviceId, on: false })
    const after = await read()
    assert.equal(after.events.some(e => e.eventId === 4), false, 'held stale note cannot follow panic acknowledgement')
    assert.equal(after.events.filter(e => e.panic && e.generation === generation).length, 48)
    assert.equal((await s.req({ type: 'midiOutputSelect', ids: ['missing-never-substitute'] })).ok, false)
    assert.equal((await state()).streams[0]!.open, true)
    assert.ok((await s.req({ type: 'midiOutputDisconnect', deviceId })).ok)
    assert.equal((await state()).streams[0]!.open, false)
    assert.equal((await state()).streams[0]!.selected, true)
    assert.ok((await s.req({ type: 'midiOutputSelect', ids: [deviceId] })).ok)
    assert.equal((await state()).streams[0]!.open, true)
    const reconnectHandle = (await state()).streams[0]!.handle
    await s.req({ type: 'midiOutputTestHold', deviceId, on: true })
    for (let batch = 0; batch < 9; batch++) {
      assert.ok((await s.req({ type: 'midiBatch', events: Array.from({ length: 128 }, (_, i) => ({ ...ev(1000 + batch * 128 + i), track: reconnectHandle, sample: 512 + batch * 128 })) })).ok)
      assert.ok((await s.req({ type: 'advanceNull', frames: 128 })).ok)
    }
    await until(async () => (await state()).streams[0]!.failed)
    assert.ok((await state()).streams[0]!.refused > 0, 'worker overflow interrupts rather than silently dropping a successful output stream')
    assert.ok((await s.req({ type: 'midiOutputSelect', ids: [deviceId] })).ok, 'failed worker requires explicit replacement')
    await s.req({ type: 'closeDevice' })
    assert.equal((await s.req({ type: 'midiClock' })).result!['valid'], false)
    assert.ok((await s.req({ type: 'midiOutputSelect', ids: [] })).ok)
  } finally { await s.close() }
  const normal = await new Raw().start()
  try {
    await normal.hello(6)
    assert.equal((await normal.req({ type: 'midiOutputSelect', ids: [deviceId] })).ok, false)
    assert.equal((await normal.req({ type: 'midiOutputTestRead', deviceId })).ok, false)
  } finally { await normal.close() }
})

test('MIDI output system messages (MTC send): quarter frames in order at their due time, cancel drops pending ones, full frame passes', { skip }, async () => {
  const s = await new Raw().start(['--test-hooks'])
  const deviceId = 'mm-test-midi-output'
  type Sent = { bytes: number[]; dueNs: number; sentNs: number; panic: boolean; system: boolean }
  const read = async () => ((await s.req({ type: 'midiOutputTestRead', deviceId })).result! as { events: Sent[] }).events
  const send = async (cancel: boolean, packets: Array<{ bytes: number[]; dueNs: number }>) => s.req({ type: 'midiOutputSystem', deviceId, cancel, packets })
  const system: Sent[] = []
  async function until(check: () => boolean, ms = 3000) {
    for (const end = Date.now() + ms; Date.now() < end;) { system.push(...(await read()).filter(e => e.system)); if (check()) return; await sleep(5) }
    assert.fail('MIDI worker did not send the expected system messages')
  }
  try {
    assert.ok((await s.hello(PROTOCOL_VERSION)).ok)
    assert.equal((await send(false, [])).ok, false, 'needs a selected output')
    assert.ok((await s.req({ type: 'midiOutputSelect', ids: [deviceId] })).ok)
    for (const bad of [[0x90, 60, 100], [0xf1, 0x80], [0xf2, 0x80, 2], [0xf2, 1], [0xf8, 1], [0xfe], [0xf0, 0x7f, 0x7f, 1, 1, 0, 0, 0, 0, 0xf8]]) {
      assert.equal((await send(false, [{ bytes: bad, dueNs: 0 }])).ok, false, `refuses ${bad.join(',')}`)
    }
    const now = Number((await send(false, [])).result!['nowHostNs'])
    assert.ok(now > 0)
    // Quarter frames for 01:02:03:04 @ 25 fps, 10 ms apart, starting 30 ms from now.
    const qf = [0x04, 0x10, 0x23, 0x30, 0x42, 0x50, 0x61, 0x72].map(d => [0xf1, d])
    const r = await send(false, qf.map((bytes, k) => ({ bytes, dueNs: now + 30e6 + k * 10e6 })))
    assert.equal(r.ok, true); assert.equal(r.result!['queued'], 8)
    await until(() => system.length >= 8)
    assert.deepEqual(system.slice(0, 8).map(e => e.bytes), qf, 'in order, exact bytes')
    for (const e of system.slice(0, 8)) assert.ok(e.sentNs >= e.dueNs, 'never sent before it is due')
    // A locate: pending quarter frames 400 ms out are cancelled; the full frame goes out now.
    const later = Number((await send(false, qf.map((bytes, k) => ({ bytes, dueNs: now + 400e6 + k * 10e6 })))).result!['nowHostNs'])
    const full = [0xf0, 0x7f, 0x7f, 0x01, 0x01, 0x21, 0x02, 0x03, 0x04, 0xf7]
    assert.ok((await send(true, [{ bytes: full, dueNs: later }])).ok)
    await until(() => system.some(e => e.bytes.length === 10))
    await sleep(600)
    system.push(...(await read()).filter(e => e.system))
    assert.deepEqual(system.slice(8).map(e => e.bytes), [full], 'cancelled quarter frames never sent; one full frame')
    assert.ok(system.every(e => !e.panic))
  } finally { await s.close() }
})

test('MIDI output system messages (ST6a clock leader): F8/FA/FB/FC and F2 lo hi accepted and sent in order; other 1/2/3-byte shapes refused', { skip }, async () => {
  const s = await new Raw().start(['--test-hooks'])
  const deviceId = 'mm-test-midi-output'
  type Sent = { bytes: number[]; dueNs: number; sentNs: number; panic: boolean; system: boolean }
  const read = async () => ((await s.req({ type: 'midiOutputTestRead', deviceId })).result! as { events: Sent[] }).events
  const send = async (cancel: boolean, packets: Array<{ bytes: number[]; dueNs: number }>) => s.req({ type: 'midiOutputSystem', deviceId, cancel, packets })
  try {
    assert.ok((await s.hello(PROTOCOL_VERSION)).ok)
    assert.ok((await s.req({ type: 'midiOutputSelect', ids: [deviceId] })).ok)
    for (const bad of [[0xf9], [0xfd], [0xfe], [0xff], [0xf3, 1, 2], [0xf2, 0x80, 0], [0xf2, 0, 0x80], [0xf8, 0], [0xf2, 1], [0x90, 60, 100], [0xf2]]) {
      assert.equal((await send(false, [{ bytes: bad, dueNs: 0 }])).ok, false, `refuses ${bad.join(',')}`)
    }
    const now = Number((await send(false, [])).result!['nowHostNs'])
    const msgs = [[0xf2, 0x10, 0x01], [0xfa], [0xf8], [0xfb], [0xfc]]
    const r = await send(false, msgs.map((bytes, k) => ({ bytes, dueNs: now + 30e6 + k * 5e6 })))
    assert.equal(r.ok, true); assert.equal(r.result!['queued'], 5)
    const got: Sent[] = []
    for (const end = Date.now() + 3000; Date.now() < end && got.length < 5;) { got.push(...(await read()).filter(e => e.system)); await sleep(5) }
    assert.deepEqual(got.map(e => e.bytes), msgs, 'in order, exact bytes')
  } finally { await s.close() }
})

test('MIDI sync input (ST6a): off by default, clock/transport/MTC bytes drained with host timestamps, never touches a take', { skip }, async () => {
  const s = await new Raw().start(['--test-hooks'])
  const deviceId = 'mm-test-midi-input'
  type Pull = { packets: Array<{ data: number[]; receivedHostNs: number }>; enabled: boolean; accepted: number; dropped: number; nowHostNs: number }
  const pull = async () => (await s.req({ type: 'midiSyncPull', deviceId })).result as unknown as Pull
  try {
    assert.ok((await s.hello(6)).ok)
    assert.equal((await s.req({ type: 'midiSyncPull', deviceId })).ok, false, 'needs a selected input')
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [deviceId] })).ok)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0xf8], [0xfa]] })).ok)
    const off = await pull()
    assert.equal(off.enabled, false); assert.deepEqual(off.packets, []); assert.equal(off.accepted, 0)
    assert.ok((await s.req({ type: 'midiSyncSet', deviceId, on: true })).ok)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0xfa], [0xf8], [0xf1, 0x25], [0xf2, 0x10, 0x01], [0xfc]] })).ok)
    const st = (await s.req({ type: 'midiInputState' })).result!['streams'] as Array<{ interrupted: boolean; pending: boolean }>
    assert.equal(st[0]?.interrupted, false, 'transport/MTC bytes never abort a take')
    assert.equal(st[0]?.pending, false, 'and are never recorded as take events')
    const on = await pull()
    assert.equal(on.enabled, true)
    assert.deepEqual(on.packets.map(p => p.data), [[0xfa], [0xf8], [0xf1, 0x25], [0xf2, 0x10, 0x01], [0xfc]])
    assert.ok(on.packets.every((p, i, a) => p.receivedHostNs > 0 && (i === 0 || p.receivedHostNs >= a[i - 1]!.receivedHostNs) && p.receivedHostNs <= on.nowHostNs))
    assert.equal(on.accepted, 5); assert.equal(on.dropped, 0)
    assert.deepEqual((await pull()).packets, [], 'pull is destructive')
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: false })).ok)
    assert.equal((await s.req({ type: 'midiSyncSet', deviceId, on: 'yes' as unknown as boolean })).ok, false)
  } finally { await s.close() }
})

test('MIDI port input: explicit selection, no auto-record, bounded capture, retained overflow and explicit reconnect', { skip }, async () => {
  const s = await new Raw().start(['--test-hooks'])
  const deviceId = 'mm-test-midi-input'
  const streams = async () => (await s.req({ type: 'midiInputState' })).result!['streams'] as Array<{ open: boolean; capturing: boolean; pending: boolean; interrupted: boolean; accepted: number; refused: number }>
  try {
    assert.ok((await s.hello(6)).ok)
    assert.deepEqual(await streams(), [])
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [deviceId] })).ok)
    assert.equal((await streams())[0]?.capturing, false)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0x90, 60, 100]] })).ok)
    assert.equal((await streams())[0]?.accepted, 1)
    assert.equal((await streams())[0]?.pending, false, 'unarmed activity never starts a take')
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0xfe], [0xf8]] })).ok)
    assert.equal((await streams())[0]?.interrupted, false, 'heartbeat traffic does not abort musical capture')
    assert.equal((await s.req({ type: 'midiInputSelect', ids: [] })).ok, false, 'selection cannot discard active capture')
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0x90, 61, 100], [0xb0, 64, 127], [0x80, 61, 0]] })).ok)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: false })).ok)
    const captured = (await s.req({ type: 'midiInputPull', deviceId })).result!['packets'] as Array<{ data: number[]; deviceTimeSeconds: number; receivedHostNs: number }>
    assert.deepEqual(captured.map(p => p.data), [[0x90, 61, 100], [0xb0, 64, 127], [0x80, 61, 0]])
    assert.ok(captured.every(p => Number.isFinite(p.deviceTimeSeconds) && p.receivedHostNs >= 0))
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok)
    for (let i = 0; i < 9; i++) assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: Array.from({ length: 128 }, () => [0x90, 62, 100]) })).ok)
    const overflow = (await streams())[0]!
    assert.equal(overflow.interrupted, true); assert.equal(overflow.refused, 1)
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: false })).ok)
    assert.equal((await s.req({ type: 'midiInputSelect', ids: [deviceId] })).ok, false, 'retained events prevent reconnect')
    let kept = 0
    for (let i = 0; i < 8; i++) kept += ((await s.req({ type: 'midiInputPull', deviceId })).result!['packets'] as unknown[]).length
    assert.equal(kept, 1024)
    assert.ok((await s.req({ type: 'midiInputDisconnect', deviceId })).ok)
    assert.equal((await streams())[0]?.open, false)
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [deviceId] })).ok, 'explicit drained reconnect only')
    assert.equal((await streams())[0]?.capturing, false)
    assert.equal((await streams())[0]?.interrupted, false)
    assert.equal((await s.req({ type: 'midiInputSelect', ids: ['missing-never-substitute'] })).ok, false)
    assert.equal((await streams())[0]?.open, true, 'failed replacement preserves old port')
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: true })).ok)
    assert.ok((await s.req({ type: 'midiInputInject', deviceId, messages: [[0xf0, 1, 2, 0xf7]] })).ok)
    assert.equal((await streams())[0]?.interrupted, true, 'unsupported capture cannot be called successful')
    assert.ok((await s.req({ type: 'midiInputCapture', deviceId, on: false })).ok)
    assert.ok((await s.req({ type: 'midiInputSelect', ids: [] })).ok)
    assert.deepEqual(await streams(), [])
  } finally { await s.close() }
  const normal = await new Raw().start()
  try {
    assert.ok((await normal.hello(6)).ok)
    assert.equal((await normal.req({ type: 'midiInputSelect', ids: [deviceId] })).ok, false, 'test input cannot exist in normal mode')
  } finally { await normal.close() }
})

test('protocol6 MIDI real callback: negotiation, validators, exact offsets, bounded whole-batch refusal and no fake consumer', { skip }, async () => {
  const old = await new Raw().start(['--test-hooks'])
  try {
    assert.ok((await old.hello(5)).ok)
    assert.match((await old.req({ type: 'midiStatus' })).error ?? '', /needs protocol 6/)
  } finally { await old.close() }
  const s = await new Raw().start(['--test-hooks'])
  const ev = (sample: number, eventId: number) => ({ sample, track: 1, eventId, kind: 'noteOn', channel: 0, number: 60, value: 100 })
  try {
    assert.ok((await s.hello(6)).ok)
    const midiDevices = await s.req({ type: 'midiDevices' })
    assert.ok(midiDevices.ok)
    assert.ok(validateMidiDevices(midiDevices.result))
    assert.equal((await s.req({ type: 'midiStatus' })).result!['clock'], 0, 'discovery never opens the audio clock')
    assert.ok((await s.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })).ok)
    const invalid = [[], [ev(-1, 1)], [{ ...ev(0, 1), kind: 'sysex' }], [{ ...ev(0, 1), channel: 16 }], [{ ...ev(0, 1), value: 128 }], [{ ...ev(0, 1), extra: true }], [ev(2, 1), ev(1, 2)], new Array(129).fill(ev(0, 1))]
    for (const events of invalid) {
      const msg = { type: 'midiBatch', id: 1, events }
      assert.equal(validateRequest(msg).ok, false)
      assert.equal((await s.req(msg)).ok, false)
    }
    assert.ok((await s.req({ type: 'midiBatch', events: [ev(0, 1), ev(255, 2), ev(256, 3)] })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    const first = (await s.req({ type: 'midiTestRead' })).result!
    assert.deepEqual(first['events'], [{ eventId: 1, sample: 0, offset: 0 }, { eventId: 2, sample: 255, offset: 255 }])
    assert.ok((await s.req({ type: 'advanceNull', frames: 64 })).ok)
    assert.deepEqual((await s.req({ type: 'midiTestRead' })).result!['events'], [{ eventId: 3, sample: 256, offset: 0 }])
    for (let i = 0; i < 8; i++) assert.ok((await s.req({ type: 'midiBatch', events: Array.from({ length: 128 }, (_, n) => ev(10000, i * 128 + n + 4)) })).ok)
    assert.equal((await s.req({ type: 'midiBatch', events: [ev(10000, 9999)] })).ok, false)
    const status = (await s.req({ type: 'midiStatus' })).result!
    assert.equal(status['refused'], 1); assert.equal(status['productionConsumer'], false)
    assert.ok((await s.req({ type: 'advanceNull', frames: 10000 })).ok)
    const ids: number[] = []
    for (let i = 0; i < 8; i++) {
      const result = (await s.req({ type: 'midiTestRead' })).result!
      assert.equal(result['observerDropped'], 0)
      ids.push(...(result['events'] as { eventId: number }[]).map(e => e.eventId))
    }
    assert.deepEqual(ids, Array.from({ length: 1024 }, (_, i) => i + 4))
    const clock = Number((await s.req({ type: 'midiStatus' })).result!['clock'])
    assert.ok((await s.req({ type: 'midiBatch', events: [ev(1000000, 2000)] })).ok)
    const cancelled = await s.req({ type: 'midiCancel' })
    assert.ok(cancelled.ok)
    assert.ok((await s.req({ type: 'midiBatch', events: [ev(clock, 2001)] })).ok, 'cancel permits new earlier events without waiting for future head')
    assert.ok((await s.req({ type: 'advanceNull', frames: 64 })).ok)
    const afterCancel = (await s.req({ type: 'midiTestRead' })).result!
    assert.deepEqual(afterCancel['events'], [{ eventId: 2001, sample: clock, offset: 0 }])
    assert.equal(afterCancel['cancelled'], 1)
    assert.equal(afterCancel['appliedGeneration'], cancelled.result!['generation'])
  } finally { await s.close() }
  const normal = await new Raw().start()
  try {
    assert.ok((await normal.hello(6)).ok)
    assert.match((await normal.req({ type: 'midiBatch', events: [ev(0, 1)] })).error ?? '', /consumer is unavailable/)
    assert.match((await normal.req({ type: 'midiTestRead' })).error ?? '', /test hooks are off/)
  } finally { await normal.close() }
})

test('instrument host protocol (DAW-D8c cp4): test-hooks only, authenticated lifecycle, refusals and retire', { skip }, async () => {
  const graph = { master: 1, tracks: [{ id: 'syn', gain: 1, pan: 0, clips: [] }, { id: 'other', gain: 1, pan: 0, clips: [] }] }
  const note = (sample: number, eventId: number, kind: string, number = 60) => ({ sample, track: 7, eventId, kind, channel: 0, number, value: 100 })
  const prepare = { type: 'instrumentPrepare', tracks: [{ id: 'syn', track: 7 }] }
  // schema agreement
  for (const bad of [{ tracks: [] }, { tracks: [{ id: 'syn', track: 0 }] }, { tracks: [{ id: 'syn', track: 7 }, { id: 'syn', track: 8 }] }, { tracks: [{ id: 'a', track: 7 }, { id: 'b', track: 7 }] },
    { tracks: [{ id: 'syn', track: 7, extra: 1 }] }, { tracks: Array.from({ length: 9 }, (_, i) => ({ id: `t${i}`, track: i + 1 })) }])
    assert.equal(validateRequest({ type: 'instrumentPrepare', id: 1, ...bad }).ok, false)
  assert.ok(validateRequest({ ...prepare, id: 1 }).ok)
  const normal = await new Raw().start()
  try {
    assert.ok((await normal.hello(7)).ok)
    assert.ok((await normal.req({ type: 'setGraph', graph })).ok)
    assert.ok((await normal.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: false })).ok)
    for (const msg of [prepare, { type: 'instrumentActivate' }, { type: 'instrumentRetire' }, { type: 'instrumentStatus' }])
      assert.match((await normal.req(msg)).error ?? '', /instruments are off/)
  } finally { await normal.close() }
  // 7d-i: --instruments alone is the product capability: instrument messages work, test-only devices and hooks stay off.
  const product = await new Raw().start(['--instruments'])
  try {
    assert.ok((await product.hello(7)).ok)
    assert.ok((await product.req({ type: 'instrumentStatus' })).ok)
    assert.match((await product.req({ type: 'instrumentPrepare', tracks: [{ id: 'syn', track: 7 }] })).error ?? '', /no graph is set/)
    assert.match((await product.req({ type: 'midiTestRead' })).error ?? '', /test hooks are off/)
    const devices = await product.req({ type: 'midiDevices' })
    assert.ok(!JSON.stringify(devices.result ?? {}).includes('mm-test-midi'), 'no virtual test MIDI devices in product mode')
  } finally { await product.close() }
  const s = await new Raw().start(['--test-hooks'])
  try {
    assert.ok((await s.hello(7)).ok)
    assert.match((await s.req(prepare)).error ?? '', /no graph is set/)
    assert.ok((await s.req({ type: 'setGraph', graph })).ok)
    assert.match((await s.req(prepare)).error ?? '', /clock device must be open/)
    assert.ok((await s.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })).ok)
    assert.match((await s.req({ type: 'instrumentActivate' })).error ?? '', /no prepared instrument host/)
    assert.match((await s.req({ type: 'instrumentPrepare', tracks: [{ id: 'missing', track: 7 }] })).error ?? '', /unknown graph track/)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none', 'a refused prepare leaves nothing behind')
    const prepared = await s.req(prepare)
    assert.ok(prepared.ok, prepared.error ?? '')
    assert.equal(prepared.result!['state'], 'prepared')
    assert.match((await s.req(prepare)).error ?? '', /already exists/)
    // prepared but not active: the old Handoff path still owns the clock and hardware events
    assert.ok((await s.req({ type: 'midiBatch', events: [note(0, 1, 'noteOn')] })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    assert.deepEqual((await s.req({ type: 'midiTestRead' })).result!['events'], [{ eventId: 1, sample: 0, offset: 0 }])
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['dispatches'], 0)
    // a Stop (cancel) between prepare and activate changes the generation: activation is refused, never latched silently
    assert.ok((await s.req({ type: 'midiCancel' })).ok)
    assert.match((await s.req({ type: 'instrumentActivate' })).error ?? '', /generation changed/)
    assert.ok((await s.req({ type: 'instrumentRetire' })).ok)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none')
    assert.ok((await s.req(prepare)).ok)
    const active = await s.req({ type: 'instrumentActivate' })
    assert.ok(active.ok, active.error ?? '')
    assert.equal(active.result!['state'], 'active')
    const clock = Number((await s.req({ type: 'midiStatus' })).result!['clock'])
    assert.ok((await s.req({ type: 'midiBatch', events: [{ ...note(clock, 10, 'noteOn'), track: 7 }, { ...note(clock, 11, 'noteOn'), track: 9 }, { ...note(clock + 1, 12, 'pitchBend'), track: 7 }] })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    const st = (await s.req({ type: 'instrumentStatus' })).result!
    assert.equal(st['routed'], 2, 'the instrument track note and bend reach their source; the other track does not')
    assert.equal(st['unsupported'], 0)
    assert.deepEqual(((await s.req({ type: 'midiTestRead' })).result!['events'] as { eventId: number }[]).map((e) => e.eventId), [10, 11, 12], 'the debug observer still sees every event once, in order')
    assert.equal(st['refusals'], 0); assert.equal(st['silenced'], false)
    // the authorized funnel cancel (midiCancel) must not latch the host muted
    assert.ok((await s.req({ type: 'midiCancel' })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    assert.ok((await s.req({ type: 'midiBatch', events: [note(Number((await s.req({ type: 'midiStatus' })).result!['clock']), 20, 'noteOn')] })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    const after = (await s.req({ type: 'instrumentStatus' })).result!
    assert.equal(after['silenced'], false, 'funnel cancel does not latch'); assert.equal(after['refusals'], 0); assert.equal(after['routed'], 3)
    // live mixer edits do not retire or disturb the active host; retire then returns events to the plain Handoff path
    assert.ok((await s.req({ type: 'setTrack', track: 'syn', gain: 0.5 })).ok)
    assert.ok((await s.req({ type: 'setMaster', gain: 0.8 })).ok)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'active', 'setTrack/setMaster keep the host active')
    assert.ok((await s.req({ type: 'instrumentRetire' })).ok)
    const retired = (await s.req({ type: 'instrumentStatus' })).result!
    assert.equal(retired['state'], 'none')
    const dispatchesBefore = retired['dispatches']
    assert.ok((await s.req({ type: 'midiBatch', events: [note(Number((await s.req({ type: 'midiStatus' })).result!['clock']), 30, 'noteOn')] })).ok)
    assert.ok((await s.req({ type: 'advanceNull', frames: 256 })).ok)
    assert.deepEqual(((await s.req({ type: 'midiTestRead' })).result!['events'] as { eventId: number }[]).map((e) => e.eventId), [20, 30], 'after retire the Handoff path delivers the observer events again')
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['dispatches'], dispatchesBefore, 'a retired host dispatches nothing')
    // setGraph retires the host (re-prepare required); the retire path is idempotent
    assert.ok((await s.req({ type: 'setGraph', graph })).ok)
    assert.ok((await s.req(prepare)).ok)
    assert.ok((await s.req({ type: 'instrumentActivate' })).ok)
    assert.ok((await s.req({ type: 'setGraph', graph })).ok)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none')
    assert.ok((await s.req(prepare)).ok)
    assert.ok((await s.req({ type: 'instrumentActivate' })).ok)
    assert.ok((await s.req({ type: 'closeDevice' })).ok)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none', 'closing the device retires the host')
    assert.ok((await s.req({ type: 'instrumentRetire' })).ok)
  } finally { await s.close() }
})

test('sampler instrument prepare (DAW-D10 cp4d): clip handles resolve, refusals leave nothing behind, budget releases on retire', { skip }, async () => {
  const graph = { master: 1, tracks: [{ id: 'smp', gain: 1, pan: 0, clips: [] }, { id: 'syn', gain: 1, pan: 0, clips: [] }] }
  const sampler = (clip: number, extra: Record<string, unknown> = {}) => ({ type: 'instrumentPrepare', tracks: [{ id: 'smp', track: 3, sampler: { zones: [{ clip, ...extra }] } }] })
  const s = await new Raw().start(['--test-hooks'])
  try {
    assert.ok((await s.hello(7)).ok)
    assert.ok((await s.req({ type: 'setGraph', graph })).ok)
    assert.ok((await s.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })).ok)
    assert.match((await s.req(sampler(9))).error ?? '', /unknown clip/)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none', 'a refused prepare leaves nothing behind')
    assert.match((await s.req({ type: 'instrumentPrepare', tracks: [{ id: 'smp', track: 3, sampler: { zones: [{ clip: 9 }] }, voice: {} }] })).error ?? '', /synth or a sampler|invalid/)
    assert.ok((await s.req({ type: 'loadClip', handle: 9, sampleRate: 48000, frames: 4096 })).ok)
    assert.ok((await s.req({ type: 'endClip', handle: 9, frames: 4096 })).ok)
    const prepared = await s.req(sampler(9, { lowNote: 0, highNote: 127, rootNote: 60 }))
    assert.ok(prepared.ok, prepared.error ?? '')
    assert.equal(prepared.result!['state'], 'prepared')
    assert.ok((await s.req({ type: 'instrumentActivate' })).ok)
    assert.ok((await s.req({ type: 'instrumentRetire' })).ok)
    // the reservation was released: the same clip can be prepared again, and a retired host leaves no budget behind
    assert.ok((await s.req(sampler(9))).ok)
    assert.ok((await s.req({ type: 'instrumentRetire' })).ok)
    // over the sampler cap: nothing is prepared and the error is explicit
    const big = 1 << 22
    let handle = 20
    let refused = ''
    for (let n = 0; n < 40 && !refused; n++, handle++) {
      const load = await s.req({ type: 'loadClip', handle, sampleRate: 48000, frames: big })
      if (!load.ok) break
      await s.req({ type: 'endClip', handle, frames: big })
      const r = await s.req({ type: 'instrumentPrepare', tracks: [{ id: 'smp', track: 3, sampler: { zones: Array.from({ length: n + 1 }, (_, k) => ({ clip: 20 + k })) } }] })
      if (!r.ok) refused = r.error ?? ''
      else await s.req({ type: 'instrumentRetire' })
    }
    assert.match(refused, /sampler memory limit/)
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none')
    assert.ok((await s.req(sampler(9))).ok, 'a refused over-cap prepare released everything it reserved')
  } finally { await s.close() }
})

test('offline sampler render (DAW-D10 cp4d-3d): zones resolve against loaded clips, an unknown clip is refused, an unready page fails the render', { skip }, async () => {
  const graph = { master: 1, tracks: [{ id: 'smp', gain: 1, pan: 0, clips: [] }] }
  const spec = { sampleRate: 48000, startSample: 0, lengthSamples: 9600, format: 'wav', bitDepth: 32, dither: 'none', seed: 1 }
  const score = [{ sample: 0, track: 3, eventId: 1, kind: 'noteOn', channel: 0, number: 60, value: 100 }, { sample: 4800, track: 3, eventId: 2, kind: 'noteOff', channel: 0, number: 60, value: 0 }]
  const ins = (clip: number) => ({ tracks: [{ id: 'smp', track: 3, sampler: { zones: [{ clip, lowNote: 0, highNote: 127, rootNote: 60 }] } }], score })
  const s = await new Raw().start(['--test-hooks'])
  try {
    assert.ok((await s.hello(7)).ok)
    assert.ok((await s.req({ type: 'setGraph', graph })).ok)
    assert.ok(validateRequest({ type: 'renderOffline', id: 1, ...spec, instruments: ins(9) }).ok)
    assert.equal(validateRequest({ type: 'renderOffline', id: 1, ...spec, instruments: { tracks: [{ id: 'smp', track: 3, sampler: { zones: [{ clip: 9 }] }, voice: {} }], score } }).ok, false, 'synth and sampler together are refused')
    assert.match((await s.req({ type: 'renderOffline', ...spec, instruments: ins(9) })).error ?? '', /unknown clip/)
    assert.ok((await s.req({ type: 'renderPull', frames: 16 })).error, 'a refused start leaves no render active')
    // a clip that was loaded but never finished streaming (pages not ready): the render must FAIL, never produce silence
    assert.ok((await s.req({ type: 'loadClip', handle: 9, sampleRate: 48000, frames: 4096 })).ok)
    const started = await s.req({ type: 'renderOffline', ...spec, instruments: ins(9) })
    let failed = !started.ok
    for (let i = 0; started.ok && i < 10 && !failed; i++) {
      const pull = await s.req({ type: 'renderPull', frames: 4096 })
      if (!pull.ok) failed = true
      else if (pull.result!['done']) break
      if (failed) assert.match(pull.error ?? '', /sample was not ready/)
    }
    assert.ok(failed, 'an unready sample page fails the offline render')
  } finally { await s.close() }
})

test('offline instrument render (DAW-D8c cp6b): test-hooks only, deterministic, private to the render, schema parity', { skip }, async () => {
  const graph = { master: 1, tracks: [{ id: 'syn', gain: 1, pan: 0, clips: [] }, { id: 'other', gain: 1, pan: 0, clips: [] }] }
  const spec = { sampleRate: 48000, startSample: 0, lengthSamples: 9600, format: 'wav', bitDepth: 32, dither: 'none', seed: 1 }
  const note = (sample: number, eventId: number, kind: string) => ({ sample, track: 7, eventId, kind, channel: 0, number: 60, value: 100 })
  const score = [note(0, 1, 'noteOn'), note(4800, 2, 'noteOff')]
  const ins = { tracks: [{ id: 'syn', track: 7 }], score }
  const schemaBad: Record<string, unknown>[] = [
    { ...spec, instruments: { tracks: [], score } }, { ...spec, instruments: { tracks: ins.tracks } }, { ...spec, instruments: { ...ins, extra: 1 } },
    { ...spec, instruments: { tracks: [{ id: 'syn', track: 7 }, { id: 'syn', track: 8 }], score } }, { ...spec, instruments: { ...ins, score: [score[1], score[0]] } },
    { ...spec, instruments: { ...ins, score: [{ ...score[0], kind: 'bogus' }] } }, { ...spec, instruments: ins, events: [] }, { ...spec, instruments: 'x' }
  ]
  for (const m of schemaBad) assert.equal(validateRequest({ type: 'renderOffline', id: 1, ...m }).ok, false, `TS rejects ${JSON.stringify(m)}`)
  assert.ok(validateRequest({ type: 'renderOffline', id: 1, ...spec, instruments: ins }).ok)
  assert.ok(validateRequest({ type: 'renderOffline', id: 1, ...spec, instruments: { ...ins, score: [] } }).ok, 'an empty score is a valid (silent) render')
  const render = async (s: Raw, instruments: unknown) => {
    const started = await s.req({ type: 'renderOffline', ...spec, instruments })
    if (!started.ok) return { error: started.error ?? '' }
    let last: Record<string, unknown> = {}
    for (let i = 0; i < 10; i++) {
      const pull = await s.req({ type: 'renderPull', frames: 4096 })
      assert.ok(pull.ok, pull.error ?? '')
      last = pull.result!
      if (last['done']) break
    }
    assert.equal(last['done'], true)
    return { hash: String(last['floatHash']), peak: Number(last['peak']), missing: Number(last['missingFrames']) }
  }
  const normal = await new Raw().start()
  try {
    assert.ok((await normal.hello(7)).ok)
    assert.ok((await normal.req({ type: 'setGraph', graph })).ok)
    assert.match((await normal.req({ type: 'renderOffline', ...spec, instruments: ins })).error ?? '', /instruments are off/)
    assert.ok((await normal.req({ type: 'renderOffline', ...spec })).ok, 'a plain render still works without hooks')
  } finally { await normal.close() }
  const s = await new Raw().start(['--test-hooks'])
  try {
    assert.ok((await s.hello(7)).ok)
    assert.match((await render(s, ins)).error ?? '', /no graph is set/)
    assert.ok((await s.req({ type: 'setGraph', graph })).ok)
    for (const m of schemaBad) assert.equal((await s.req({ type: 'renderOffline', ...m })).ok, false, `native rejects ${JSON.stringify(m)}`)
    assert.match((await render(s, { tracks: [{ id: 'missing', track: 7 }], score })).error ?? '', /unknown graph track/)
    assert.match((await render(s, { tracks: ins.tracks, score: [{ ...score[0], track: 9 }] })).error ?? '', /unknown track/)
    assert.ok((await s.req({ type: 'renderPull', frames: 16 })).error, 'a refused start leaves no render active')
    const a = await render(s, ins)
    assert.equal(a.error, undefined)
    assert.ok((a.peak ?? 0) > 0.001, `the note is audible (peak ${a.peak})`)
    assert.equal(a.missing, 0)
    const b = await render(s, ins)
    assert.equal(b.hash, a.hash, 'the same score renders byte-identically')
    const silent = await render(s, { ...ins, score: [] })
    assert.equal(silent.peak, 0)
    assert.notEqual(silent.hash, a.hash)
    // DAW-D9 cp4: a per-track voice reaches the synth (different sound), is deterministic, and the native side refuses bad voices
    const pad = { attack: 0.6, decay: 0.8, sustain: 0.75, release: 1.5, filter: true, cutoff: 4000, q: 0.5, lfoHz: 0.3, lfoDepth: 0.15, gain: 0.2 }
    const withVoice = (voice: unknown) => ({ tracks: [{ id: 'syn', track: 7, voice }], score })
    const v1 = await render(s, withVoice(pad))
    assert.equal(v1.error, undefined)
    assert.notEqual(v1.hash, a.hash, 'a different voice renders a different sound')
    assert.equal((await render(s, withVoice(pad))).hash, v1.hash, 'the same voice renders byte-identically')
    const init = { attack: 0.005, decay: 0.05, sustain: 0.7, release: 0.1, filter: true, cutoff: 18000, q: 0.7071067811865476, lfoHz: 5, lfoDepth: 0, gain: 0.25 }
    assert.equal((await render(s, withVoice(init))).hash, a.hash, 'the Init voice equals the default voice')
    for (const bad of [{ ...pad, gain: 1 }, { ...pad, q: 5 }, { ...pad, extra: 1 }, { ...pad, filter: 'yes' }, {}, { ...pad, cutoff: 40000 }])
      assert.ok((await render(s, withVoice(bad))).error, `native refuses ${JSON.stringify(bad)}`)
    assert.ok((await s.req({ type: 'renderPull', frames: 16 })).error, 'a refused voice leaves no render active')
    // the render is private: no live host exists and the live graph is still source-free
    assert.equal((await s.req({ type: 'instrumentStatus' })).result!['state'], 'none')
    const plain = await s.req({ type: 'renderOffline', ...spec })
    assert.ok(plain.ok, 'a plain render after instrument renders is source-free')
    assert.equal(((await s.req({ type: 'renderPull', frames: 4096 })).result!)['frames'], 4096)
  } finally { await s.close() }
})

type Ev = { name: string; data: Record<string, unknown> }
type Rep = { ok: boolean; result?: Record<string, unknown>; error?: string }

class Raw {
  child!: ChildProcess
  sock!: net.Socket
  events: Ev[] = []
  exitCode: number | null | undefined
  private reader = new FrameReader()
  private waiting = new Map<number, (r: Rep) => void>()
  private nextId = 1
  readonly name = `\\\\.\\pipe\\mm-audio-${randomBytes(12).toString('hex')}`

  async start(extraArgs: string[] = [], connect = true): Promise<this> {
    this.child = spawn(opts!.command, ['--headless', ...extraArgs, '--pipe', this.name], { stdio: 'ignore', windowsHide: true })
    this.child.on('exit', (c) => (this.exitCode = c))
    if (connect) await this.connect()
    return this
  }

  async connect(): Promise<void> {
    for (let i = 0; i < 400; i++) {
      const ok = await new Promise<net.Socket | null>((res) => {
        const s = net.connect(this.name)
        s.once('connect', () => res(s))
        s.once('error', () => {
          s.destroy()
          res(null)
        })
      })
      if (ok) {
        this.sock = ok
        ok.on('error', () => {})
        ok.on('data', (b: Buffer) => {
          for (const f of this.reader.push(b)) {
            if (f.type !== FRAME_JSON) continue
            const p = parseJsonPayload(f.payload)
            if (!p.ok) continue
            const m = validateIncoming(p.value)
            if (!m.ok) continue
            if (m.value.type === 'event') this.events.push({ name: m.value.name, data: m.value.data })
            else this.waiting.get(m.value.id)?.(m.value.ok ? { ok: true, result: m.value.result } : { ok: false, error: m.value.error })
          }
        })
        return
      }
      await sleep(25)
    }
    throw new Error('could not connect to the service pipe')
  }

  req(msg: Record<string, unknown>, ms = 3000): Promise<Rep> {
    const id = this.nextId++
    return new Promise((res) => {
      const t = setTimeout(() => res({ ok: false, error: 'timeout' }), ms)
      this.waiting.set(id, (r) => {
        clearTimeout(t)
        res(r)
      })
      this.sock.write(encodeJson({ ...msg, id } as never))
    })
  }

  async hello(version: number): Promise<Rep> {
    return this.req({ type: 'hello', version })
  }

  async exited(ms = 5000): Promise<number | null | undefined> {
    for (let i = 0; i < ms / 20 && this.exitCode === undefined; i++) await sleep(20)
    return this.exitCode
  }

  async close(): Promise<void> {
    try {
      this.sock?.destroy()
    } catch {
      /* already gone */
    }
    if (this.exitCode === undefined) {
      await this.exited(1500)
      if (this.exitCode === undefined) this.child.kill()
    }
  }
}

// ---- pipe security ----

test('pipe ACL: a protected DACL with one ACE for the current user, read back from the live pipe', { skip }, async () => {
  const c = await new Raw().start()
  try {
    assert.equal((await c.hello(2)).result?.['version'], 2)
    const r = await c.req({ type: 'getSecurity' })
    assert.ok(r.ok, r.error ?? '')
    const s = r.result!
    assert.equal(s['daclPresent'], true)
    assert.equal(s['aceCount'], 1, 'no SYSTEM, Administrators or Everyone entry')
    assert.equal(s['onlyCurrentUser'], true)
    assert.equal(s['daclProtected'], true)
    assert.equal(s['remoteClientsRejected'], true)
    assert.equal(s['maxInstances'], 1)
    assert.equal(s['clientVerified'], true)
    // GA (generic all) is stored by Windows as FA (file all access) once mapped for a pipe.
    assert.match(String(s['sddl']), /^D:P\(A;;(GA|FA);;;S-1-5-[\d-]+\)$/, 'SDDL: protected, one allow ACE, full access, a user SID')
  } finally {
    await c.close()
  }
})

test('pipe name outside \\\\.\\pipe\\mm-audio- is refused (exit 2); missing --headless too', { skip }, () => {
  for (const args of [['--headless', '--pipe', '\\\\.\\pipe\\evil'], ['--headless', '--pipe', '\\\\.\\pipe\\mm-audi'], ['--headless', '--pipe', 'mm-audio-x'], ['--headless'], ['--pipe', '\\\\.\\pipe\\mm-audio-abc']]) {
    const r = spawnSync(opts!.command, args, { timeout: 10000, windowsHide: true })
    assert.equal(r.status, 2, args.join(' '))
  }
})

test('a client that is not the process that started the service is dropped (exit 6)', { skip }, async () => {
  const c = await new Raw().start([], false)
  // a different process (a child of this test, not the service's parent... the service's parent is THIS process) connects first
  const other = spawn(process.execPath, ['-e', `const n=require('net');(function t(){const s=n.connect(${JSON.stringify(c.name)});s.on('error',()=>setTimeout(t,25));s.on('connect',()=>setTimeout(()=>process.exit(0),3000))})()`], { stdio: 'ignore', windowsHide: true })
  try {
    assert.equal(await c.exited(10000), 6, 'the service refused a client whose pid is not its parent')
  } finally {
    other.kill()
    await c.close()
  }
})

test('a second connection to the same pipe is impossible (one instance)', { skip }, async () => {
  const c = await new Raw().start()
  try {
    assert.ok((await c.hello(2)).ok)
    // A busy single-instance pipe makes Windows wait for a free instance, so "not connected within 1.5 s" is the expected outcome.
    const second = await new Promise<string>((res) => {
      const s = net.connect(c.name)
      const t = setTimeout(() => {
        s.destroy()
        res('blocked')
      }, 1500)
      s.once('connect', () => {
        clearTimeout(t)
        s.destroy()
        res('connected')
      })
      s.once('error', (e: NodeJS.ErrnoException) => {
        clearTimeout(t)
        res(e.code ?? 'error')
      })
    })
    assert.notEqual(second, 'connected')
    assert.ok((await c.req({ type: 'ping' })).ok, 'the first client is unaffected')
  } finally {
    await c.close()
  }
})

test('the service exits by itself when nobody ever connects', { skip, timeout: 40000 }, async () => {
  const c = await new Raw().start([], false)
  try {
    const code = await c.exited(30000)
    assert.equal(code, 5)
  } finally {
    await c.close()
  }
})

// ---- version negotiation ----

test('hello negotiates min(client, service); a v1 client works and cannot use v2 requests', { skip }, async () => {
  const old = await new Raw().start()
  try {
    assert.equal((await old.hello(1)).result?.['version'], 1)
    const r = await old.req({ type: 'getLatency' })
    assert.equal(r.ok, false)
    assert.equal(r.error, 'needs protocol 2')
    assert.ok((await old.req({ type: 'getEngineState' })).ok, 'v1 requests still work')
    assert.ok((await old.req({ type: 'ping' })).ok)
  } finally {
    await old.close()
  }
  const next = await new Raw().start()
  try {
    assert.equal((await next.hello(99)).result?.['version'], PROTOCOL_VERSION, 'a newer client is answered with what the service speaks')
    assert.ok((await next.req({ type: 'getLatency' })).ok)
  } finally {
    await next.close()
  }
  const zero = await new Raw().start()
  try {
    const r = await zero.hello(0)
    assert.equal(r.ok, false)
  } finally {
    await zero.close()
  }
})

// ---- validator parity and bad frames ----

test('native validators agree with src/shared/audioProtocol.ts on v2 requests', { skip }, async () => {
  const c = await new Raw().start()
  try {
    await c.hello(2)
    const spec = { sampleRate: 48000, startSample: 0, lengthSamples: 48000, format: 'wav', bitDepth: 24, dither: 'tpdf', seed: 1 }
    const ev = { channel: 'music', source: 's', atSample: 0, inSample: 0, lengthSamples: 10, gain: 1 }
    const bad: Record<string, unknown>[] = [
      { type: 'setClockMaster', master: 'both' }, { type: 'setClockMaster' }, { type: 'setTransportReports', hz: 10 }, { type: 'setTransportReports', hz: 61 },
      { type: 'setTransportReports', hz: 30.5 }, { type: 'openNullDevice', sampleRate: 22050, bufferFrames: 256 }, { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 100 },
      { type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: 'yes' }, { type: 'advanceNull', frames: 0 }, { type: 'advanceNull', frames: 1.5 },
      { type: 'advanceNull', frames: 1e9 }, { type: 'getLatency', extra: 1 }, { type: 'renderOffline', ...spec, sampleRate: 11025 }, { type: 'renderOffline', ...spec, lengthSamples: 0 },
      { type: 'renderOffline', ...spec, format: 'mp3' }, { type: 'renderOffline', ...spec, bitDepth: 20 }, { type: 'renderOffline', ...spec, dither: 'noise' },
      { type: 'renderOffline', ...spec, bitDepth: 32, dither: 'tpdf' }, { type: 'renderOffline', ...spec, seed: -1 }, { type: 'renderOffline', ...spec, seed: 2 ** 32 },
      { type: 'renderOffline', ...spec, seed: undefined }, { type: 'renderOffline', ...spec, path: 'C:/x.wav' }, { type: 'renderOffline', ...spec, events: [{ ...ev, gain: 99 }] },
      { type: 'renderOffline', ...spec, events: [{ ...ev, rate: 0 }] }, { type: 'renderOffline', ...spec, events: [{ ...ev, path: 'C:/secret.mp4' }] },
      { type: 'renderOffline', ...spec, events: [{ ...ev, lengthSamples: 0 }] }, { type: 'renderOffline', ...spec, events: [{ ...ev, fades: [{ type: 'sideways', startSample: 0, lengthSamples: 1 }] }] },
      { type: 'renderOffline', ...spec, events: Array.from({ length: 257 }, () => ev) }, { type: 'renderOffline', ...spec, events: 'none' }
    ]
    for (const m of bad) {
      assert.equal(validateRequest({ ...m, id: 1 }).ok, false, `TS rejects ${JSON.stringify(m)}`)
      const r = await c.req(m)
      assert.equal(r.ok, false, `native rejects ${JSON.stringify(m)}`)
      assert.doesNotMatch(String(r.error), /needs protocol|not supported yet/, `rejected by validation, not by the dispatcher: ${JSON.stringify(m)} -> ${r.error}`)
    }
    // a valid offline request passes validation on both sides; the event-list form is a later release (DAW-B8 renders the graph)
    assert.equal(validateRequest({ type: 'renderOffline', id: 1, ...spec }).ok, true)
    const r = await c.req({ type: 'renderOffline', ...spec, events: [{ ...ev, fades: [{ type: 'in', startSample: 0, lengthSamples: 4 }], rate: 1 }] })
    assert.equal(r.ok, false)
    assert.match(String(r.error), /not supported yet/)
    for (const m of [{ type: 'setClockMaster', master: 'video' }, { type: 'setClockMaster', master: 'audio' }, { type: 'setTransportReports', hz: 0 }, { type: 'setTransportReports', hz: 30 }, { type: 'getLatency' }, { type: 'getTransportState' }]) {
      assert.equal((await c.req(m)).ok, true, JSON.stringify(m))
    }
    assert.ok((await c.req({ type: 'ping' })).ok, 'still healthy')
  } finally {
    await c.close()
  }
})

test('bad frames: garbage JSON and unknown types get error replies; an oversize frame ends the connection (exit 4); the service never hangs', { skip }, async () => {
  const c = await new Raw().start()
  try {
    await c.hello(2)
    let seed = 99
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff)
    for (let i = 0; i < 40; i++) {
      const n = 1 + Math.floor(rnd() * 60)
      const b = new Uint8Array(n)
      for (let j = 0; j < n; j++) b[j] = 32 + Math.floor(rnd() * 90)
      c.sock.write(encodeFrame(FRAME_JSON, b))
    }
    c.sock.write(encodeFrame(FRAME_JSON, new TextEncoder().encode('{"type":"getLatency","id":1e999}')))
    c.sock.write(encodeFrame(FRAME_JSON, new TextEncoder().encode('[1,2,3]')))
    c.sock.write(encodeFrame(1, new Uint8Array([1, 2, 3]))) // reserved binary frame: ignored
    assert.ok((await c.req({ type: 'ping' })).ok, 'alive after garbage')
    const tp = await c.req({ type: 'getTransportState' })
    assert.ok(tp.ok)
    assert.equal(validateTransportState(tp.result).ok, true, 'reply passes the shared validator')
    c.sock.write(new Uint8Array([0xff, 0xff, 0xff, 0x7f])) // 2 GiB length
    assert.equal(await c.exited(5000), 4)
  } finally {
    await c.close()
  }
})

// ---- null device and transport reports ----

test('null device (manual clock): position advances exactly, for any buffer size', { skip }, async () => {
  const positions: number[] = []
  for (const buf of [64, 256, 2048]) {
    const c = await new Raw().start(['--test-hooks'])
    try {
      await c.hello(2)
      const o = await c.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: buf, manual: true })
      assert.ok(o.ok, o.error ?? '')
      assert.equal(o.result!['nullClock'], true)
      assert.equal(o.result!['state'], 'closed', 'no audio device was opened')
      let t = await c.req({ type: 'getTransportState' })
      assert.equal(t.result!['samplePosition'], 0)
      assert.equal(t.result!['playing'], false)
      assert.equal(t.result!['clockSource'], 'null')
      assert.equal(t.result!['syncState'], 'locked')
      assert.ok((await c.req({ type: 'transport', action: 'play' })).ok)
      for (let i = 0; i < 10; i++) assert.ok((await c.req({ type: 'advanceNull', frames: 480 })).ok)
      t = await c.req({ type: 'getTransportState' })
      assert.equal(t.result!['samplePosition'], 4800, `10 x 480 frames (buffer ${buf})`)
      assert.equal(t.result!['playing'], true)
      assert.equal(validateTransportState(t.result).ok, true)
      assert.ok((await c.req({ type: 'advanceNull', frames: 10001 })).ok)
      t = await c.req({ type: 'getTransportState' })
      positions.push(Number(t.result!['samplePosition']))
      assert.ok((await c.req({ type: 'transport', action: 'stop' })).ok)
      await c.req({ type: 'advanceNull', frames: 100 })
      const s = await c.req({ type: 'getTransportState' })
      assert.equal(s.result!['playing'], false)
      assert.equal(s.result!['samplePosition'], 4800 + 10001, 'stopped: the position holds')
      assert.ok((await c.req({ type: 'transport', action: 'locate', position: 96000 })).ok)
      await c.req({ type: 'advanceNull', frames: 1 })
      assert.equal((await c.req({ type: 'getTransportState' })).result!['samplePosition'], 96000)
    } finally {
      await c.close()
    }
  }
  assert.deepEqual(positions, [14801, 14801, 14801], 'same result for every buffer size')
})

// DAW-ASIO2c §5: the round trip is measured by the real service path (impulse out, input 1 recorded on the audio thread) and
// correlated in main with findRoundTrip. The null device's test-hook cable returns the impulse after exactly the injected delay.
async function readRoundTrip(c: Raw, start: Record<string, unknown> = { type: 'measureRoundTrip' }): Promise<{ rate: number; samples: Float32Array }> {
  const first = await c.req(start)
  assert.ok(first.ok, first.error ?? '')
  const total = Number(first.result!['frames'])
  const out = new Float32Array(total)
  let r = first.result!
  for (;;) {
    const off = Number(r['offset']), n = Number(r['count'])
    const bytes = Buffer.from(String(r['data']), 'base64')
    assert.equal(bytes.length, n * 4)
    out.set(new Float32Array(bytes.buffer, bytes.byteOffset, n), off)
    if (off + n >= total || n === 0) break
    const next = await c.req({ type: start['type'], offset: off + n })
    assert.ok(next.ok, next.error ?? '')
    r = next.result!
  }
  return { rate: Number(first.result!['sampleRate']), samples: out }
}

test('measureRoundTrip (DAW-ASIO2c): null device with a simulated cable measures exactly the injected delay; no cable = no loopback', { skip }, async () => {
  const { findRoundTrip, makeImpulse, NO_LOOPBACK } = await import('../../src/shared/audioRoundTrip')
  const impulse = makeImpulse(64)
  for (const delay of [0, 37, 480]) {
    const c = await new Raw().start(['--test-hooks'])
    try {
      await c.hello(PROTOCOL_VERSION)
      assert.ok((await c.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true, loopbackDelayFrames: delay })).ok)
      const { rate, samples } = await readRoundTrip(c)
      assert.equal(rate, 48000)
      assert.equal(samples.length, 48000 + 64, 'impulse + 1 s')
      let maxDiff = 0
      for (let i = 0; i < 64; i++) maxDiff = Math.max(maxDiff, Math.abs(samples[delay + i]! - impulse[i]!))
      assert.ok(maxDiff < 1e-6, `native impulse = makeImpulse(64) (max diff ${maxDiff})`)
      const r = findRoundTrip(impulse, samples)
      assert.deepEqual(r.ok ? r.samples : r, delay)
    } finally {
      await c.close()
    }
  }
  const c = await new Raw().start(['--test-hooks'])
  try {
    await c.hello(PROTOCOL_VERSION)
    const none = await c.req({ type: 'measureRoundTrip' })
    assert.ok(!none.ok && /no device or clock is open/.test(String(none.error)))
    assert.ok(!(await c.req({ type: 'measureRoundTrip', offset: 0 })).ok, 'nothing recorded yet')
    assert.ok((await c.req({ type: 'openNullDevice', sampleRate: 44100, bufferFrames: 512, manual: true })).ok)
    // HW-SCARLETT-2d: the input channel is 1-based; 0 and > 64 are refused, 2 is accepted (an absent input records silence).
    assert.ok(!(await c.req({ type: 'measureRoundTrip', inputChannel: 0 })).ok, 'input channel 0 refused')
    assert.ok(!(await c.req({ type: 'measureRoundTrip', inputChannel: 65 })).ok, 'input channel 65 refused')
    const ch2 = await c.req({ type: 'measureRoundTrip', inputChannel: 2 })
    assert.ok(ch2.ok, ch2.error ?? '')
    const { samples } = await readRoundTrip(c)
    assert.equal(samples.length, 44100 + 64)
    assert.equal(samples.every((x) => x === 0), true, 'no cable: silence comes back')
    assert.deepEqual(findRoundTrip(impulse, samples), { ok: false, error: NO_LOOPBACK })
  } finally {
    await c.close()
  }
  const plain = await new Raw().start()
  try {
    await plain.hello(PROTOCOL_VERSION)
    const o = await plain.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, loopbackDelayFrames: 10 })
    assert.ok(!o.ok && /test hooks are off/.test(String(o.error)), 'the simulated cable is a test hook')
    // Paced null clock (product path, real time): the measurement waits for the audio thread; silence -> no loopback.
    assert.ok((await plain.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })).ok)
    const { samples } = await readRoundTrip(plain)
    assert.equal(samples.length, 48000 + 64)
    assert.deepEqual(findRoundTrip(impulse, samples), { ok: false, error: NO_LOOPBACK })
    const v9 = await new Raw().start()
    try {
      await v9.hello(9)
      assert.match(String((await v9.req({ type: 'measureRoundTrip' })).error), /needs protocol 10/)
      assert.match(String((await v9.req({ type: 'loudnessRead' })).error), /needs protocol 11/) // DAW-GAP-MT1
    } finally {
      await v9.close()
    }
  } finally {
    await plain.close()
  }
})

// Acoustic Space Designer (protocol 29): the service plays the room sweep through the real capture path; its sweep equals
// makeSweep() of spaceMeasure.ts, and deconvolving the recording of the simulated cable gives a single tap at the delay.
test('measureSweep (protocol 29): native sweep = makeSweep, the cable comes back as an impulse at the delay; bad fields refused', { skip }, async () => {
  const { makeSweep, deconvolve, onsetFrame } = await import('../../src/shared/music/spaceMeasure')
  const c = await new Raw().start(['--test-hooks'])
  try {
    await c.hello(PROTOCOL_VERSION)
    const delay = 211
    assert.ok((await c.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true, loopbackDelayFrames: delay })).ok)
    const { rate, samples } = await readRoundTrip(c, { type: 'measureSweep', startHz: 30, endHz: 18000, seconds: 1, level: 0.4, tailSeconds: 0.5 })
    assert.equal(rate, 48000)
    assert.equal(samples.length, 48000 + 24000, 'sweep + tail')
    const sweep = makeSweep({ startHz: 30, endHz: 18000, seconds: 1, level: 0.4, sampleRate: 48000 })
    let maxDiff = 0
    for (let i = 0; i < sweep.length; i++) maxDiff = Math.max(maxDiff, Math.abs(samples[delay + i]! - sweep[i]!))
    assert.ok(maxDiff < 1e-6, `native sweep = makeSweep (max diff ${maxDiff})`)
    const ir = deconvolve(sweep, samples, 4800)
    let peak = 0
    for (let i = 1; i < ir.length; i++) if (Math.abs(ir[i]!) > Math.abs(ir[peak]!)) peak = i
    assert.equal(peak, delay, 'the cable is a single tap at the injected delay')
    // Band-limited (30 Hz..18 kHz) pre-ringing may cross -20 dB a few frames early.
    assert.ok(Math.abs(onsetFrame(ir) - delay) <= 4, `onset ${onsetFrame(ir)}`)
    // Bounds: endHz above 0.48 x rate, a too-short sweep, a zero level and input 0 are refused with a reason.
    assert.match(String((await c.req({ type: 'measureSweep', endHz: 23500 })).error), /end frequency/)
    assert.ok(!(await c.req({ type: 'measureSweep', seconds: 0.5 })).ok)
    assert.ok(!(await c.req({ type: 'measureSweep', level: 0 })).ok)
    assert.ok(!(await c.req({ type: 'measureSweep', inputChannel: 0 })).ok)
  } finally {
    await c.close()
  }
  const v28 = await new Raw().start()
  try {
    await v28.hello(28)
    assert.match(String((await v28.req({ type: 'measureSweep' })).error), /needs protocol 29/)
  } finally {
    await v28.close()
  }
})

test('manual null clock and advanceNull need --test-hooks; a null clock cannot be opened over a running one without reset', { skip }, async () => {
  const c = await new Raw().start()
  try {
    await c.hello(2)
    const m = await c.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256, manual: true })
    assert.equal(m.ok, false)
    assert.match(String(m.error), /test hooks are off/)
    assert.equal((await c.req({ type: 'advanceNull', frames: 10 })).ok, false)
    assert.equal((await c.req({ type: 'renderBlocks', sampleRate: 48000, frames: 10, blockSize: 10 })).ok, false)
  } finally {
    await c.close()
  }
})

test('null device (paced): runs at real time with no audio device, reports at 20-60 Hz, latency is 0', { skip, timeout: 30000 }, async () => {
  const c = await new Raw().start()
  try {
    await c.hello(2)
    const o = await c.req({ type: 'openNullDevice', sampleRate: 48000, bufferFrames: 256 })
    assert.ok(o.ok, o.error ?? '')
    assert.ok((await c.req({ type: 'transport', action: 'play' })).ok)
    c.events.length = 0
    const t0 = Date.now()
    await sleep(1500)
    const secs = (Date.now() - t0) / 1000
    const reports = c.events.filter((e) => e.name === 'transportState').map((e) => e.data)
    const rate = reports.length / secs
    assert.ok(rate >= 15 && rate <= 70, `report rate ${rate.toFixed(1)} Hz`)
    let prevSeq = -1, prevPos = -1, prevNs = -1
    for (const r of reports) {
      assert.equal(validateTransportState(r).ok, true)
      assert.equal(r['clockSource'], 'null')
      assert.equal(r['outputLatencySamples'], 0)
      assert.ok(Number(r['seq']) > prevSeq && Number(r['samplePosition']) >= prevPos && Number(r['hostTimeNs']) >= prevNs, 'seq, position and host time never go backwards')
      prevSeq = Number(r['seq']); prevPos = Number(r['samplePosition']); prevNs = Number(r['hostTimeNs'])
    }
    const last = reports[reports.length - 1]!
    const expected = secs * 48000
    assert.ok(Number(last['samplePosition']) > expected * 0.7 && Number(last['samplePosition']) < expected * 1.3, `position ${last['samplePosition']} vs ~${expected}`)
    // the report rate can be changed and switched off
    assert.ok((await c.req({ type: 'setTransportReports', hz: 0 })).ok)
    await sleep(100)
    c.events.length = 0
    await sleep(500)
    assert.equal(c.events.filter((e) => e.name === 'transportState').length, 0, 'reports off')
    assert.ok((await c.req({ type: 'ping' })).ok)
    // closeDevice stops the clock; shutdown is clean
    assert.ok((await c.req({ type: 'closeDevice' })).ok)
    assert.ok((await c.req({ type: 'shutdown' })).ok)
    assert.equal(await c.exited(5000), 0)
  } finally {
    await c.close()
  }
})

test('clock master and sync state are reported', { skip }, async () => {
  const c = await new Raw().start(['--test-hooks'])
  try {
    await c.hello(2)
    await c.req({ type: 'openNullDevice', sampleRate: 44100, bufferFrames: 128, manual: true })
    let r = await c.req({ type: 'setClockMaster', master: 'video' })
    assert.equal(r.result!['master'], 'video')
    assert.equal(r.result!['syncState'], 'following')
    assert.equal(r.result!['sampleRate'], 44100)
    r = await c.req({ type: 'setClockMaster', master: 'audio' })
    assert.equal(r.result!['syncState'], 'locked')
    assert.equal((await c.req({ type: 'getLatency' })).result!['outputLatencySamples'], 0)
  } finally {
    await c.close()
  }
})

// ---- device loss with a real device (skips when the machine has none) ----

test('device lost while playing: the clock continues on the null device, events say so, the device comes back', { skip, timeout: 60000 }, async () => {
  const c = await new Raw().start(['--test-hooks'])
  try {
    await c.hello(2)
    const l = await c.req({ type: 'listDevices', backend: 'wasapi-shared' })
    const outs = (l.result?.['outputs'] ?? []) as { id: string; isDefault: boolean }[]
    if (outs.length === 0) return console.log('DEVICE LOSS CHECK: no output device on this machine')
    const out = outs.find((d) => d.isDefault) ?? outs[0]!
    const o = await c.req({ type: 'openDevice', backend: 'wasapi-shared', outputId: out.id, sampleRate: 48000, bufferFrames: 256 })
    if (!o.ok) return console.log(`DEVICE LOSS CHECK: could not open the device: ${o.error}`)
    assert.ok((await c.req({ type: 'transport', action: 'play' })).ok)
    await sleep(400)
    const before = (await c.req({ type: 'getTransportState' })).result!
    assert.equal(before['clockSource'], 'device')
    assert.equal(before['syncState'], 'locked')
    assert.ok(Number(before['outputLatencySamples']) > 0, 'a real device reports output latency')
    c.events.length = 0
    assert.ok((await c.req({ type: 'debugUnplug', plugged: false })).ok)
    await sleep(600)
    const lost = c.events.find((e) => e.name === 'deviceLost')
    assert.ok(lost, 'deviceLost event')
    assert.equal(lost.data['fallback'], 'null')
    const mid = (await c.req({ type: 'getTransportState' })).result!
    assert.equal(mid['clockSource'], 'null')
    assert.equal(mid['syncState'], 'fallback')
    assert.equal(mid['playing'], true, 'playback continues')
    assert.ok(Number(mid['samplePosition']) > Number(before['samplePosition']) + 48000 * 0.3, 'the clock kept running without a device')
    await sleep(300)
    const later = (await c.req({ type: 'getTransportState' })).result!
    assert.ok(Number(later['samplePosition']) > Number(mid['samplePosition']), 'still advancing')
    assert.ok((await c.req({ type: 'ping' })).ok, 'no hang')
    c.events.length = 0
    assert.ok((await c.req({ type: 'debugUnplug', plugged: true })).ok)
    for (let i = 0; i < 60 && !c.events.some((e) => e.name === 'deviceRestored'); i++) await sleep(100)
    assert.ok(c.events.some((e) => e.name === 'deviceRestored'), 'deviceRestored event')
    const after = (await c.req({ type: 'getTransportState' })).result!
    assert.equal(after['clockSource'], 'device')
    assert.equal(after['syncState'], 'locked')
    assert.ok(Number(after['samplePosition']) >= Number(later['samplePosition']), 'position continued across the switch')
    assert.equal(after['playing'], true)
  } finally {
    await c.close()
  }
})
