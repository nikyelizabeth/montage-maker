import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm, readFile } from 'node:fs/promises'
import path from 'node:path'
import os from 'node:os'
import { MidiRecordingCapture, type MidiCaptureGrant } from '../src/main/midiRecordingCapture'
import { MidiRecordingJournal, recoverMidiJournal, midiJournalPath } from '../src/main/midiRecordingStore'
import type { AudioService, EngineStatus } from '../src/main/audioService'
import type { AudioReply } from '../src/shared/audioProtocol'

const inputId = 'private-capture-input', id = 'ab'.repeat(16), domain = 'cd'.repeat(16)
class Port {
  status: EngineStatus = 'ready'; protocolVersion = 7; pid = 10
  ready: ((restarted: boolean) => void)[] = []; capturing = false; ackCalls = 0; unsupported = 0; interrupted = false
  next = 1; held: ReturnType<Port['packet']>[] = []; queue: ReturnType<Port['packet']>[] = []
  failAck = false; failStart = false; loseAckResponse = false; beforeReply: ((type: string) => void) | null = null
  addReadyListener(fn: (restarted: boolean) => void) { this.ready.push(fn); return () => { this.ready = this.ready.filter(listener => listener !== fn) } }
  packet(sample = 101) { return { data: [0x90, 60, 100], deviceTimeSeconds: 1, receivedDeviceTimeSeconds: 1, receivedHostNs: 1e9 + Math.round((sample - 100) * 1e9 / 48000) } }
  async request(req: Parameters<AudioService['request']>[0]): Promise<AudioReply> {
    let result: Record<string, unknown> = {}
    const ok = (): AudioReply => ({ type: 'reply', id: 1, ok: true, result })
    if (req.type === 'midiInputState') result = { streams: [{ id: inputId, name: 'Fixture', selected: true, open: true, capturing: this.capturing, interrupted: this.interrupted, pending: !!(this.held.length + this.queue.length), accepted: 0, unsupported: this.unsupported, refused: 0 }] }
    else if (req.type === 'midiClock') result = { valid: true, sample: 100, hostTimeNs: 1e9, nowHostNs: 1e9, sampleRate: 48000, outputLatencySamples: 0 }
    else if (req.type === 'midiInputCapture') {
      this.capturing = req.on
      if (req.on && this.failStart) return { type: 'reply', id: 1, ok: false, error: 'fixture partial start' }
    }
    else if (req.type === 'midiInputLease') {
      if (!this.held.length) this.held = this.queue.splice(0, 128)
      result = { leaseId: this.held.length ? this.next : 0, packets: structuredClone(this.held), capturing: this.capturing, pending: !!(this.held.length + this.queue.length), interrupted: this.interrupted, accepted: 0, unsupported: this.unsupported, refused: 0, timing: 0 }
    } else if (req.type === 'midiInputAck') {
      this.ackCalls++
      if (this.failAck) return { type: 'reply', id: 1, ok: false, error: 'fixture failure' }
      if (req.leaseId === this.next) { this.held = []; this.next++ }
      if (this.loseAckResponse) { this.loseAckResponse = false; return { type: 'reply', id: 1, ok: false, error: 'fixture lost reply' } }
    } else throw new Error('Unexpected request: ' + req.type)
    this.beforeReply?.(req.type)
    return ok()
  }
}
async function fixture(run: (f: { root: string; port: Port; capture: MidiRecordingCapture; grant: MidiCaptureGrant; revoke: () => void; journal: () => MidiRecordingJournal }) => Promise<void>) {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-midi-capture-'))
  const key = Buffer.alloc(32, 7), scope = { protected: true as const, domain, key: () => authorized ? key : null }
  let authorized = true, journal: MidiRecordingJournal | undefined
  const port = new Port(), capture = new MidiRecordingCapture(port)
  const grant: MidiCaptureGrant = {
    current: () => authorized,
    context: { formatVersion: 1, projectToken: 'private-project-capture', sampleRate: 48000, tempo: { tempo: [{ tick: 0, bpm: 120 }], sig: [{ bar: 1, num: 4, den: 4 }] }, projectStartSample: 24000, routes: [{ inputId, trackId: 'keys' }] },
    open: async context => journal = await MidiRecordingJournal.create(root, id, scope, context)
  }
  try { await run({ root, port, capture, grant, revoke: () => { authorized = false }, journal: () => journal! }) }
  finally {
    await capture.dispose(); assert.equal(port.ready.length, 0); await journal?.close().catch(() => {}); key.fill(0)
    const resolved = path.resolve(root)
    assert.equal(path.dirname(resolved).toLowerCase(), path.resolve(os.tmpdir()).toLowerCase())
    assert.ok(path.basename(resolved).startsWith('mm-midi-capture-'))
    await rm(resolved, { recursive: true, force: true })
  }
}
const read = (root: string) => recoverMidiJournal(root, id, { protected: true, domain, key: () => Buffer.alloc(32, 7) })

test('single-pass capture drains bounded batches to encrypted fsync before ack, freezes context and completes', async () => fixture(async f => {
  await f.capture.start(f.grant)
  f.grant.context.routes[0].trackId = 'mutated'
  f.port.queue.push(...Array.from({ length: 260 }, (_, n) => f.port.packet(101 + n)))
  const state = await f.capture.stop()
  assert.equal(state.phase, 'finished'); assert.equal(state.durablePackets, 260); assert.equal(state.interrupted, false)
  assert.equal(f.port.ackCalls, 3); assert.equal(f.port.capturing, false)
  const r = await read(f.root)
  assert.equal(r.packetCount, 260); assert.equal(r.complete, true); assert.equal(r.context?.routes[0].trackId, 'keys')
  assert.equal((await readFile(midiJournalPath(f.root, id))).includes(Buffer.from('private-project-capture')), false)
  assert.equal('packets' in f.capture.state, false)
}))
test('journal failure stops capture and retains the unacknowledged native batch', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  f.journal().append = async () => { throw new Error('injected write failure') }
  await assert.rejects(f.capture.poll(), /write failure/)
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.port.ackCalls, 0); assert.equal(f.port.held.length, 1); assert.equal(f.port.capturing, false)
  const r = await read(f.root); assert.equal(r.packetCount, 0); assert.equal(r.interrupted, true)
}))
test('lost acknowledgement response retries only the durable token and never appends duplicate packets', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet()); f.port.loseAckResponse = true
  await assert.rejects(f.capture.poll(), /native request/)
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.port.held.length, 0)
  await f.capture.retryAcknowledgements()
  assert.equal(f.port.ackCalls, 2)
  const r = await read(f.root); assert.equal(r.packetCount, 1); assert.equal(r.complete, false)
  assert.equal(f.capture.state.phase, 'retained')
}))
test('authority revoked during native lease read stops before plaintext persistence or acknowledgement', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  f.port.beforeReply = type => { if (type === 'midiInputLease') f.revoke() }
  await assert.rejects(f.capture.poll(), /authority/)
  assert.equal(f.port.capturing, false); assert.equal(f.port.held.length, 1); assert.equal(f.port.ackCalls, 0)
  assert.equal((await read(f.root)).packetCount, 0)
}))
test('authority revoked during fsync keeps ciphertext but retains native ack and refuses retry after lock', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  const append = f.journal().append.bind(f.journal())
  f.journal().append = async record => { const result = await append(record); f.revoke(); return result }
  await assert.rejects(f.capture.poll(), /authority/)
  assert.equal(f.port.held.length, 1); assert.equal(f.port.ackCalls, 0)
  assert.equal((await read(f.root)).packetCount, 1)
  await assert.rejects(f.capture.retryAcknowledgements(), /authority/)
}))
test('same-pid engine restart invalidates capture and never stops or acknowledges the replacement engine', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  f.port.ready.forEach(fn => fn(true))
  await assert.rejects(f.capture.poll(), /authority/)
  assert.equal(f.port.ackCalls, 0); assert.equal((await read(f.root)).packetCount, 0)
}))
test('unsupported native input stops producers, preserves valid packets and completes only as interrupted', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet()); f.port.unsupported = 1
  const state = await f.capture.poll()
  assert.equal(state.phase, 'finished'); assert.equal(state.interrupted, true); assert.equal(f.port.capturing, false)
  const r = await read(f.root); assert.equal(r.packetCount, 1); assert.equal(r.complete, true); assert.equal(r.interrupted, true); assert.equal(r.endReason, 'overflow')
}))
test('invalid authority, older protocol and pending streams never begin a new capture', async () => fixture(async f => {
  f.port.protocolVersion = 6
  await assert.rejects(f.capture.start(f.grant), /protocol7/)
  assert.equal(f.capture.state.phase, 'idle')
  f.port.protocolVersion = 7; f.port.queue.push(f.port.packet())
  await assert.rejects(f.capture.start(f.grant), /retains/)
  assert.equal(f.port.capturing, false); assert.equal(f.capture.state.journalId, null)
}))
test('partial native start response failure stops the producer and preserves the incomplete journal', async () => fixture(async f => {
  f.port.failStart = true
  await assert.rejects(f.capture.start(f.grant), /native request/)
  assert.equal(f.port.capturing, false); assert.equal(f.capture.state.phase, 'retained')
  const r = await read(f.root); assert.ok(r.context); assert.equal(r.complete, false); assert.equal(r.interrupted, true)
}))
test('explicit revocation while poll is awaiting a reply prevents a queued later poll from resuming capture', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  let revoked: Promise<unknown> | undefined
  f.port.beforeReply = type => { if (type === 'midiInputLease') revoked = f.capture.revoke() }
  const poll = f.capture.poll(), later = f.capture.poll()
  await assert.rejects(poll, /authority/); await assert.rejects(later, /not running/); await revoked
  assert.equal(f.port.capturing, false); assert.equal(f.port.ackCalls, 0); assert.equal(f.port.held.length, 1)
  assert.equal((await read(f.root)).packetCount, 0)
}))

// GATE-MIDI-lock-durability (Option A): bounded pre-revocation flush
import { registerMidiFlusher, flushMidiBeforeRevocation, midiFlushInProgress } from '../src/main/midiLockFlush'
test('lock flush: pending packets are durable and complete before authority is revoked', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(...Array.from({ length: 5 }, (_, n) => f.port.packet(101 + n)))
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try {
    const pending = flushMidiBeforeRevocation(250)
    assert.equal(midiFlushInProgress(), true)
    assert.equal(await pending, 'flushed'); assert.equal(midiFlushInProgress(), false)
  } finally { off() }
  f.revoke()
  const r = await read(f.root)
  assert.equal(f.capture.state.phase, 'finished'); assert.equal(r.packetCount, 5); assert.equal(r.complete, true)
  assert.equal((await readFile(midiJournalPath(f.root, id))).includes(Buffer.from('private-project-capture')), false)
}))
test('lock flush: start is refused while a flush is in progress', async () => fixture(async f => {
  await f.capture.start(f.grant)
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try {
    const pending = flushMidiBeforeRevocation(250)
    const other = new MidiRecordingCapture(new Port())
    await assert.rejects(other.start(f.grant), /lock flush/); await other.dispose()
    assert.equal(await pending, 'flushed')
  } finally { off() }
}))
test('lock flush: encryption/commit failure fails closed, retains the take and revokes', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  f.port.failAck = true
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(250), 'failed') } finally { off() }
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.capture.state.interrupted, true)
  assert.equal(f.port.capturing, false)
  const r = await read(f.root); assert.equal(r.complete, false)
}))
test('lock flush: deadline expiry revokes synchronously and shares one flight', async () => {
  let revoked = 0, release: () => void = () => {}
  const off = registerMidiFlusher({ flush: () => new Promise<void>(resolve => { release = resolve }), revoke: () => { revoked++ } })
  try {
    const first = flushMidiBeforeRevocation(20), second = flushMidiBeforeRevocation(20)
    assert.equal(first, second)
    assert.equal(await first, 'timeout'); assert.equal(revoked, 1); release()
    await new Promise(resolve => setTimeout(resolve, 5)); assert.equal(revoked, 1); assert.equal(midiFlushInProgress(), false)
  } finally { off() }
})
test('lock flush: nothing registered is a no-op and unregister is idempotent', async () => {
  assert.equal(await flushMidiBeforeRevocation(20), 'none')
  const off = registerMidiFlusher({ flush: async () => {}, revoke: () => {} }); off(); off()
  assert.equal(await flushMidiBeforeRevocation(20), 'none')
})

async function scanTree(dir: string, needles: string[]): Promise<string[]> {
  const { readdir } = await import('node:fs/promises')
  const hits: string[] = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) { hits.push(...await scanTree(full, needles)); continue }
    const bytes = await readFile(full)
    for (const needle of needles) if (bytes.includes(Buffer.from(needle))) hits.push(`${full}:${needle}`)
  }
  return hits
}
const NEEDLES = ['private-project-capture', 'private-capture-input']
test('lock flush: success leaves no plaintext project/route data in the journal tree and recovers complete', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(...Array.from({ length: 3 }, (_, n) => f.port.packet(101 + n)))
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(250), 'flushed') } finally { off() }
  f.revoke()
  assert.deepEqual(await scanTree(f.root, NEEDLES), [])
  const r = await read(f.root); assert.equal(r.packetCount, 3); assert.equal(r.complete, true); assert.equal(r.interrupted, false)
}))
test('lock flush: deadline timeout with a stalled native request revokes, retains and recovers interrupted without plaintext', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  const original = f.port.request.bind(f.port)
  f.port.request = async req => { if (req.type === 'midiInputLease') await new Promise(resolve => setTimeout(resolve, 80)); return original(req) }
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(20), 'timeout') } finally { off() }
  f.revoke()
  await new Promise(resolve => setTimeout(resolve, 200))
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.capture.state.interrupted, true); assert.equal(f.port.ackCalls, 0)
  assert.deepEqual(await scanTree(f.root, NEEDLES), [])
  const r = await read(f.root); assert.equal(r.complete, false); assert.equal(r.interrupted, true)
}))
// FIX-1.6.7-test-gaps item 1: lock during journal close/fsync, and the `stopping` phase
test('lock flush: slow journal close past the deadline fails closed; the take is never reported finished', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  const j = f.journal(), close = j.close.bind(j)
  j.close = async () => { await new Promise(resolve => setTimeout(resolve, 100)); return close() }
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(20), 'timeout') } finally { off() }
  f.revoke()
  await new Promise(resolve => setTimeout(resolve, 250))
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.capture.state.interrupted, true)
}))
test('lock flush: journal close failure fails closed with an interrupted retained take', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  const j = f.journal(), close = j.close.bind(j)
  j.close = async () => { await close(); throw new Error('injected fsync/close failure') }
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(250), 'failed') } finally { off() }
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.capture.state.interrupted, true)
}))
test('flushForLock in the stopping phase resolves only if the take finished, and throws otherwise', async () => {
  await fixture(async f => {
    await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
    const j = f.journal(), close = j.close.bind(j)
    j.close = async () => { await new Promise(resolve => setTimeout(resolve, 30)); return close() }
    const stopping = f.capture.stop()
    await new Promise(resolve => setTimeout(resolve, 5))
    assert.equal(f.capture.state.phase, 'stopping')
    await f.capture.flushForLock(); await stopping
    assert.equal(f.capture.state.phase, 'finished')
  })
  await fixture(async f => {
    await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
    const j = f.journal(), close = j.close.bind(j)
    j.close = async () => { await new Promise(resolve => setTimeout(resolve, 30)); await close(); throw new Error('injected close failure') }
    const stopping = f.capture.stop(); stopping.catch(() => {})
    await new Promise(resolve => setTimeout(resolve, 5))
    assert.equal(f.capture.state.phase, 'stopping')
    await assert.rejects(f.capture.flushForLock(), /did not finish/)
    await assert.rejects(stopping)
    assert.equal(f.capture.state.phase, 'retained')
  })
})
// FIX-1.6.7-test-gaps item 6
test('lock flush: a large take either completes inside the deadline or fails closed at it, and the flight always settles', async () => fixture(async f => {
  await f.capture.start(f.grant)
  f.port.queue.push(...Array.from({ length: 5000 }, (_, n) => f.port.packet(101 + n)))
  const off = registerMidiFlusher(f.capture.lockFlusher())
  const t0 = Date.now()
  let result
  try { result = await flushMidiBeforeRevocation(250) } finally { off() }
  assert.ok(Date.now() - t0 < 250 + 400, 'lock is never held beyond deadline plus slack')
  assert.equal(midiFlushInProgress(), false)
  f.revoke()
  await new Promise(resolve => setTimeout(resolve, 300))
  const r = await read(f.root)
  if (result === 'flushed') { assert.equal(f.capture.state.phase, 'finished'); assert.equal(r.complete, true); assert.equal(r.packetCount, 5000) }
  else { assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.capture.state.interrupted, true); assert.equal(r.complete, false) }
}))
test('lock flush: a large take with a slow journal append hits the deadline, fails closed and recovers interrupted', async () => fixture(async f => {
  await f.capture.start(f.grant)
  f.port.queue.push(...Array.from({ length: 5000 }, (_, n) => f.port.packet(101 + n)))
  const j = f.journal(), append = j.append.bind(j)
  j.append = async rec => { await new Promise(resolve => setTimeout(resolve, 60)); return append(rec) }
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(100), 'timeout') } finally { off() }
  f.revoke()
  await new Promise(resolve => setTimeout(resolve, 600))
  assert.equal(f.capture.state.phase, 'retained'); assert.equal(f.capture.state.interrupted, true)
  const r = await read(f.root); assert.equal(r.complete, false); assert.equal(r.interrupted, true)
}))
test('lock flush: journal append failure fails closed, recovers interrupted, native batch retained, no plaintext', async () => fixture(async f => {
  await f.capture.start(f.grant); f.port.queue.push(f.port.packet())
  f.journal().append = async () => { throw new Error('injected encrypt failure') }
  const off = registerMidiFlusher(f.capture.lockFlusher())
  try { assert.equal(await flushMidiBeforeRevocation(250), 'failed') } finally { off() }
  f.revoke()
  assert.equal(f.port.ackCalls, 0); assert.equal(f.port.held.length, 1); assert.equal(f.capture.state.phase, 'retained')
  assert.deepEqual(await scanTree(f.root, NEEDLES), [])
  const r = await read(f.root); assert.equal(r.packetCount, 0); assert.equal(r.complete, false); assert.equal(r.interrupted, true)
}))
