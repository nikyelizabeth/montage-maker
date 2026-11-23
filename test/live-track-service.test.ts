import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { TrackService, validateTrackFrame, sanitizeBox, type TrackReply, type TrackRequest, type TrackWorkerHandle } from '../src/main/index/trackService'
import { createRendererLiveTracker, downscaleRgba } from '../src/renderer/src/store/liveTracker'
import { DECOY_REPLIES, decoyAllows } from '../src/main/decoy'
import type { ModelEntry } from '../src/shared/models'

const frame = (w = 4, h = 4): { rgba: Uint8Array; w: number; h: number } => ({ rgba: new Uint8Array(w * h * 4), w, h })

async function setup(install: boolean): Promise<{ root: string; entry: ModelEntry }> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'mm-track-'))
  const bytes = Buffer.from('fake-yunet')
  const entry = { id: 'yunet-fake', files: [{ name: 'm.onnx', size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }] } as unknown as ModelEntry
  if (install) {
    await mkdir(path.join(root, entry.id), { recursive: true })
    await writeFile(path.join(root, entry.id, 'm.onnx'), bytes)
  }
  return { root, entry }
}

function fakeWorker(box: unknown, log: TrackRequest[]): () => TrackWorkerHandle {
  return () => {
    let onMsg: (m: TrackReply) => void = () => {}
    return {
      postMessage(m) {
        log.push(m)
        setImmediate(() => onMsg({ id: m.id, ok: true, box: m.op === 'track' ? (box as never) : null }))
      },
      on(ev: string, cb: never) { if (ev === 'message') onMsg = cb },
      kill: () => true
    } as TrackWorkerHandle
  }
}

test('validateTrackFrame rejects bad payloads and protected frames', () => {
  assert.ok(validateTrackFrame(frame()))
  assert.equal(validateTrackFrame({ ...frame(), protected: true }), null)
  assert.equal(validateTrackFrame({ rgba: new Uint8Array(3), w: 4, h: 4 }), null)
  assert.equal(validateTrackFrame({ rgba: new Uint8Array(4), w: 1.5, h: 1 }), null)
  assert.equal(validateTrackFrame({ rgba: 'x', w: 1, h: 1 }), null)
  assert.equal(validateTrackFrame({ rgba: new Uint8Array(321 * 4), w: 321, h: 1 }), null)
})

test('sanitizeBox clamps and drops unusable boxes', () => {
  assert.equal(sanitizeBox({ cx: NaN, cy: 0.2 }), null)
  assert.deepEqual(sanitizeBox({ cx: 2, cy: -1 }), { cx: 1, cy: 0 })
})

test('track returns a box with the model installed, null when missing', async () => {
  const log: TrackRequest[] = []
  const a = await setup(true)
  const svc = new TrackService({ root: a.root, entry: a.entry, fork: fakeWorker({ cx: 0.2, cy: 0.3 }, log) })
  assert.deepEqual(await svc.track(1, frame()), { cx: 0.2, cy: 0.3 })
  assert.equal(log[0]!.op, 'init')
  const b = await setup(false)
  const none = new TrackService({ root: b.root, entry: b.entry, fork: fakeWorker({ cx: 0.5, cy: 0.5 }, []) })
  assert.equal(await none.track(1, frame()), null)
  assert.equal(none.running, false)
})

test('worker error reply: null quickly, diagnostic reported, worker kept (not a 2 s timeout kill)', async () => {
  const a = await setup(true)
  const diag: string[] = []
  let killed = 0
  const fork = (): TrackWorkerHandle => {
    let onMsg: (m: TrackReply) => void = () => {}
    return {
      postMessage(m: TrackRequest) {
        setImmediate(() => onMsg(m.op === 'track' ? { id: m.id, ok: false, error: 'boom' } : { id: m.id, ok: true, box: null }))
      },
      on(ev: string, cb: never) { if (ev === 'message') onMsg = cb },
      kill: () => (killed++, true)
    } as unknown as TrackWorkerHandle
  }
  const svc = new TrackService({ root: a.root, entry: a.entry, fork, onDiag: (e) => diag.push(e) })
  const t0 = Date.now()
  assert.equal(await svc.track(1, frame()), null)
  assert.ok(Date.now() - t0 < 500)
  assert.deepEqual(diag, ['boom'])
  assert.equal(killed, 0)
  assert.equal(svc.running, true)
})

test('one worker serves many frames (no respawn per frame)', async () => {
  const a = await setup(true)
  const log: TrackRequest[] = []
  let forks = 0
  const base = fakeWorker({ cx: 0.3, cy: 0.3 }, log)
  let t = 0
  const svc = new TrackService({ root: a.root, entry: a.entry, fork: () => (forks++, base()), now: () => (t += 1000) })
  for (let i = 0; i < 4; i++) assert.deepEqual(await svc.track(1, frame()), { cx: 0.3, cy: 0.3 })
  assert.equal(forks, 1)
  assert.deepEqual(log.map((m) => m.op), ['init', 'track', 'track', 'track', 'track'])
})

test('a late timeout of a stopped worker never kills the newer healthy worker', async () => {
  const a = await setup(true)
  let forks = 0
  const killed: number[] = []
  let stuckPosted: () => void = () => {}
  const stuck = new Promise<void>((r) => { stuckPosted = r })
  const fork = (): TrackWorkerHandle => {
    const n = ++forks
    let onMsg: (m: TrackReply) => void = () => {}
    return {
      postMessage(m: TrackRequest) {
        if (n === 1 && m.op === 'track') { stuckPosted(); return } // first worker never answers a frame
        setImmediate(() => onMsg({ id: m.id, ok: true, box: m.op === 'track' ? { cx: 0.4, cy: 0.4 } : null }))
      },
      on(ev: string, cb: never) { if (ev === 'message') onMsg = cb },
      kill: () => (killed.push(n), true)
    } as unknown as TrackWorkerHandle
  }
  let t = 0
  const svc = new TrackService({ root: a.root, entry: a.entry, fork, requestTimeoutMs: 5000, now: () => (t += 1000) }) // generous: no timer may fire from machine load
  const first = svc.track(1, frame()) // stuck on worker 1
  await stuck // awaited event, not a sleep: worker 1 is forked and holds the frame (its 5 s timeout cannot race)
  await svc.stop() // e.g. Live stop / model event: fails the pending request and clears its timer
  assert.deepEqual(killed, [1])
  assert.deepEqual(await svc.track(2, frame()), { cx: 0.4, cy: 0.4 }) // worker 2 healthy
  assert.equal(await first, null)
  await new Promise((r) => setTimeout(r, 20)) // worker 1's cleared timer must not have stopped worker 2
  assert.deepEqual(killed, [1])
  assert.equal(svc.running, true)
})

test('locked/decoy refuses and kills the worker; rate limit applies', async () => {
  const a = await setup(true)
  let blocked = false
  let t = 1000
  const svc = new TrackService({ root: a.root, entry: a.entry, blocked: () => blocked, now: () => t, fork: fakeWorker({ cx: 0.1, cy: 0.1 }, []) })
  assert.ok(await svc.track(1, frame()))
  assert.equal(await svc.track(1, frame()), null) // same instant: rate limited
  t += 500
  assert.ok(await svc.track(1, frame()))
  blocked = true
  t += 500
  assert.equal(await svc.track(1, frame()), null)
  assert.equal(svc.running, false)
})

test('a decoy session cannot reach live:track or live:track-stop (default deny)', () => {
  assert.equal(decoyAllows('live:track'), false)
  assert.equal(decoyAllows('live:track-stop'), false)
  assert.equal('live:track' in DECOY_REPLIES, false)
})

test('renderer proxy never blocks, downsizes, holds briefly and skips blocked sources', async () => {
  const sent: Array<{ w: number; h: number }> = []
  let t = 0
  const tr = createRendererLiveTracker({ track: async (f) => { sent.push({ w: f.w, h: f.h }); return { cx: 0.5, cy: 0.5 } } }, () => t)
  const big = new Uint8Array(1280 * 720 * 4)
  assert.equal(await tr.track(big, 1280, 720), null) // answers at once, nothing held yet
  await new Promise((r) => setImmediate(r))
  assert.deepEqual(sent[0], { w: 320, h: 180 })
  t = 100
  assert.ok(await tr.track(big, 1280, 720)) // held box
  t = 800
  assert.equal(await tr.track(big, 1280, 720), null) // hold expired (and a new frame was sent)
  tr.setBlocked(true)
  t = 2000
  const n = sent.length
  await tr.track(big, 1280, 720)
  assert.equal(sent.length, n)
  assert.equal(downscaleRgba(new Uint8Array(16), 2, 2).w, 2)
})
