// DAW-D16b: real-time bounce. Mode choice + latency (pure), the job's real-time path (fake service: an engine whose output at
// timeline sample p is the offline render's sample p - latency), cancel, protected output, and the wire validation.
import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { randomBytes } from 'node:crypto'
import { bounceLatency, captureWindow, chooseBounceMode, insertNeedsRealtime } from '../src/shared/music/realtimeBounce'
import { newInsert, type MusicInsert } from '../src/shared/audioInserts'
import { planDerived } from '../src/shared/music/derivedAudio'
import { emptyMusicSection, type MusicSection } from '../src/shared/music/model'
import { validateRequest, requiredVersion } from '../src/shared/audioProtocol'
import { AudioRenderJobs } from '../src/main/audioRender'
import { deriveAudio, encryptedDest, plainDest } from '../src/main/derivedAudio'
import { realtimeCapture } from '../src/main/realtimeBounce'
import type { AudioService } from '../src/main/audioService'

const ins = (extra: Partial<MusicInsert> & Record<string, unknown>): MusicInsert => ({ ...newInsert('i1', 'eq'), ...extra })

test('mode: offline by default, real-time on request, forced by real-time-only or hardware inserts (bypassed ones do not count)', () => {
  assert.deepEqual(chooseBounceMode({ inserts: [] }, 'offline'), { mode: 'offline', forced: false, because: [] })
  assert.deepEqual(chooseBounceMode({}, 'realtime'), { mode: 'realtime', forced: false, because: [] })
  assert.equal(insertNeedsRealtime(ins({})), false)
  const plugin = ins({ id: 'p', realtimeOnly: true, name: 'Tape Echo' })
  const hw = ins({ id: 'h', hardware: { roundTripSamples: 312 }, name: 'Outboard comp' })
  assert.deepEqual(chooseBounceMode({ inserts: [plugin] }, 'offline'), { mode: 'realtime', forced: true, because: ['Tape Echo'] })
  assert.deepEqual(chooseBounceMode({ inserts: [ins({}), hw] }, 'offline').because, ['Outboard comp'])
  assert.equal(chooseBounceMode({ inserts: [{ ...plugin, bypass: true }] }, 'offline').mode, 'offline', 'a bypassed real-time-only insert does not force it')
})

test('latency: reported plugin latency + measured hardware round trip; unmeasured hardware is listed; window shifts later', () => {
  const plugin = ins({ id: 'p', realtimeOnly: true, latencySamples: 64 })
  const hw = ins({ id: 'h', hardware: { roundTripSamples: 312 } })
  const unmeasured = ins({ id: 'u', hardware: {}, name: 'Spring box' })
  assert.deepEqual(bounceLatency({ inserts: [plugin, hw, unmeasured] }), { samples: 376, unmeasured: ['Spring box'] })
  assert.equal(bounceLatency({ inserts: [ins({ latencySamples: 500 })] }).samples, 0, 'latency of a normal built-in is the engine\'s own (not counted)')
  assert.equal(bounceLatency({ inserts: [ins({ realtimeOnly: true, latencySamples: -5 })] }).samples, 0, 'bad values are ignored')
  assert.deepEqual(captureWindow(100, 1000, 376), { startSample: 476, lengthSamples: 1000 })
  assert.deepEqual(captureWindow(100, 1000, 0), { startSample: 100, lengthSamples: 1000 })
})

test('wire: bounceArm/bounceRead need protocol 8 and are range-checked', () => {
  assert.equal(requiredVersion('bounceArm'), 8)
  assert.equal(requiredVersion('bounceRead'), 8)
  assert.equal(validateRequest({ type: 'bounceArm', id: 1, startSample: 0, lengthSamples: 48000 }).ok, true)
  assert.equal(validateRequest({ type: 'bounceArm', id: 1, startSample: 0, lengthSamples: 0 }).ok, true, '0 disarms')
  assert.equal(validateRequest({ type: 'bounceArm', id: 1, startSample: -1, lengthSamples: 10 }).ok, false)
  assert.equal(validateRequest({ type: 'bounceRead', id: 1, frames: 4097 }).ok, false)
  assert.equal(validateRequest({ type: 'bounceRead', id: 1, frames: 4096 }).ok, true)
})

const clip = (id: string, start: number, length: number) => ({ id, media: { kind: 'music' as const, id: 'm' }, sourceStart: 0, length, start, anchor: 'absolute' as const, gainDb: 0, fadeIn: 0, fadeOut: 0 })
const section = (len = 1000): MusicSection => {
  const s = emptyMusicSection(48000)
  s.sources = [{ id: 'm', ref: 'C:\\a.wav', name: 'a', duration: 10, channels: 2, sampleRate: 48000 }]
  s.tracks = [{ id: 'a', type: 'audio', name: 'Guitar', gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip('c1', 100, len)] }]
  return s
}

/** Offline: sample p of the mix is (p + 1, -(p + 1)). Real time: the engine at timeline p outputs the mix of p - latency. */
function fakeEngine(latency: number, opts: { cancelAfterReads?: (n: number) => void; breakAt?: number } = {}) {
  const log: string[] = []
  let total = 0, sent = 0, first = 0
  let armStart = 0, armLen = 0, captured = 0, playing = false, reads = 0
  const frame = (f: Float32Array, i: number, p: number): void => { f[i * 2] = p + 1; f[i * 2 + 1] = -(p + 1) }
  const svc = {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; startSample?: number; lengthSamples?: number; frames?: number }) => {
      log.push(r.type === 'bounceArm' ? `arm ${r.startSample}+${r.lengthSamples}` : r.type)
      if (r.type === 'renderOffline') { total = r.lengthSamples!; first = r.startSample!; sent = 0; return { ok: true, result: { channels: 2, bitDepth: 32, totalFrames: total } } }
      if (r.type === 'renderPull') {
        const n = Math.min(1000, total - sent)
        const f = new Float32Array(n * 2)
        for (let i = 0; i < n; i++) frame(f, i, first + sent + i)
        sent += n
        return { ok: true, result: { frames: n, data: Buffer.from(f.buffer).toString('base64'), done: sent >= total, peak: 1, floatHash: 'h' } }
      }
      if (r.type === 'bounceArm') { armStart = r.startSample!; armLen = r.lengthSamples!; captured = 0; return { ok: true, result: {} } }
      if (r.type === 'bounceRead') {
        reads++
        opts.cancelAfterReads?.(reads)
        // Real time: nothing on the first read (transport just started), then pieces of 333 frames.
        const n = !playing || reads === 1 ? 0 : Math.min(333, armLen - captured)
        const f = new Float32Array(n * 2)
        for (let i = 0; i < n; i++) frame(f, i, armStart + captured + i - latency)
        captured += n
        const broken = opts.breakAt !== undefined && captured >= opts.breakAt
        return { ok: true, result: { armed: armLen > 0, frames: n, captured, done: captured === armLen, broken, data: Buffer.from(f.buffer).toString('base64') } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
  const transport = async (a: { action: string; position?: number }) => { log.push(a.action === 'locate' ? `locate ${a.position}` : a.action); if (a.action === 'play') playing = true; if (a.action === 'stop') playing = false; return { ok: true as const } }
  return { svc, log, transport }
}

const prep = async () => ({ ok: true, missing: [], failed: [] })
const samples = (wav: Buffer): Float32Array => new Float32Array(wav.buffer.slice(wav.byteOffset + 58, wav.byteOffset + wav.length))

test('parity: a real-time bounce (with 376 samples of compensated latency) equals the offline bounce sample for sample', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rtb-'))
  try {
    const plan = planDerived(section(), 'consolidate', ['c1'])
    assert.ok(plan.ok)
    let n = 0
    const newId = (): string => `id${++n}`
    const off = fakeEngine(0)
    const a = await deriveAudio({ plan: plan.plan, jobs: new AudioRenderJobs(off.svc), dest: plainDest(dir), newId, prepare: prep })
    assert.ok(a.ok, JSON.stringify(a))
    const e = fakeEngine(376)
    const jobs = new AudioRenderJobs(e.svc)
    const rt = realtimeCapture({ transport: e.transport, request: (r) => e.svc.request(r) as never, instruments: null, section: plan.plan.renderSection, startSample: plan.plan.startSample, lengthSamples: plan.plan.lengthSamples, latency: 376 })
    let queued = ''
    const b = await deriveAudio({ plan: plan.plan, jobs, dest: plainDest(dir), newId, prepare: prep, realtime: { ...rt, pollMs: 1 }, onQueued: (id) => { queued = id } })
    assert.ok(b.ok, JSON.stringify(b))
    assert.ok(queued)
    const wa = await readFile(a.made.source.ref), wb = await readFile(b.made.source.ref)
    assert.deepEqual(samples(wb), samples(wa), 'same samples')
    assert.equal(samples(wb)[0], 101, 'starts at the bounce start, not 376 samples early')
    assert.equal(b.made.source.contentHash, a.made.source.contentHash, 'byte-identical file')
    assert.deepEqual(e.log.filter((l) => l !== 'bounceRead'), ['stop', 'locate 100', 'arm 476+1000', 'play', 'stop', 'arm 0+0'], 'stop, locate, arm the shifted range, play; then stop and disarm')
    assert.ok(!e.log.includes('renderOffline'), 'no offline session')
    assert.equal(jobs.list()[0]!.status, 'done')
    assert.deepEqual((await readdir(dir)).filter((f) => f.endsWith('.part')), [])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('cancel mid-bounce and a broken capture: nothing is saved, the transport is stopped and the capture disarmed', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rtb-c-'))
  try {
    const plan = planDerived(section(3000), 'consolidate', ['c1'])
    assert.ok(plan.ok)
    let jobs: AudioRenderJobs | null = null
    const e = fakeEngine(0, { cancelAfterReads: (n) => { if (n === 4) assert.equal(jobs!.cancel(jobs!.list()[0]!.id), true) } })
    jobs = new AudioRenderJobs(e.svc)
    const rt = realtimeCapture({ transport: e.transport, request: (r) => e.svc.request(r) as never, instruments: null, section: plan.plan.renderSection, startSample: plan.plan.startSample, lengthSamples: plan.plan.lengthSamples, latency: 0 })
    const r = await deriveAudio({ plan: plan.plan, jobs, dest: plainDest(dir), newId: () => 'c', prepare: prep, realtime: { ...rt, pollMs: 1 } })
    assert.equal(r.ok, false)
    assert.equal(jobs.list()[0]!.status, 'cancelled')
    assert.deepEqual(await readdir(dir), [], 'no partial file')
    assert.deepEqual(e.log.slice(-2), ['stop', 'arm 0+0'])
    const b = fakeEngine(0, { breakAt: 600 })
    const jb = new AudioRenderJobs(b.svc)
    const rb = realtimeCapture({ transport: b.transport, request: (q) => b.svc.request(q) as never, instruments: null, section: plan.plan.renderSection, startSample: plan.plan.startSample, lengthSamples: plan.plan.lengthSamples, latency: 0 })
    const broken = await deriveAudio({ plan: plan.plan, jobs: jb, dest: plainDest(dir), newId: () => 'd', prepare: prep, realtime: { ...rb, pollMs: 1 } })
    assert.equal(broken.ok, false)
    assert.match((broken as { error: string }).error, /interrupted/)
    assert.deepEqual(await readdir(dir), [])
    assert.deepEqual(b.log.slice(-2), ['stop', 'arm 0+0'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('stalled transport fails with a message; protected profile writes only MMENC2', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rtb-p-'))
  try {
    const plan = planDerived(section(), 'consolidate', ['c1'])
    assert.ok(plan.ok)
    const e = fakeEngine(0)
    const stalled = realtimeCapture({ transport: async (a) => (a.action === 'play' ? { ok: true as const } : e.transport(a)), request: (r) => e.svc.request(r) as never, instruments: null, section: plan.plan.renderSection, startSample: 100, lengthSamples: 1000, latency: 0 })
    const s = await deriveAudio({ plan: plan.plan, jobs: new AudioRenderJobs(e.svc), dest: plainDest(dir), newId: () => 's', prepare: prep, realtime: { ...stalled, pollMs: 1, stallMs: 30 } })
    assert.equal(s.ok, false)
    assert.match((s as { error: string }).error, /transport stopped/)
    assert.deepEqual(await readdir(dir), [])
    const key = randomBytes(32)
    const p = fakeEngine(0)
    const rt = realtimeCapture({ transport: p.transport, request: (r) => p.svc.request(r) as never, instruments: null, section: plan.plan.renderSection, startSample: 100, lengthSamples: 1000, latency: 0 })
    const ok = await deriveAudio({ plan: plan.plan, jobs: new AudioRenderJobs(p.svc), dest: encryptedDest(dir, randomBytes(16), () => key), newId: () => 'e', prepare: prep, realtime: { ...rt, pollMs: 1 } })
    assert.ok(ok.ok, JSON.stringify(ok))
    const raw = await readFile(ok.made.source.ref)
    assert.equal(raw.subarray(0, 6).toString('latin1'), 'MMENC2')
    assert.equal(raw.includes(Buffer.from('RIFF')), false, 'no plain WAV on disk')
    assert.ok((await readdir(dir)).every((f) => f.endsWith('.mmenc')), 'only encrypted files')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
