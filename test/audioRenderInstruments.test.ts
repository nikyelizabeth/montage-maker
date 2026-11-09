import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { randomBytes } from 'node:crypto'
import os from 'node:os'
import path from 'node:path'
import { AudioRenderJobs, encryptedSink, plainSink } from '../src/main/audioRender'
import type { AudioService } from '../src/main/audioService'

// DAW-D8c 6c: the render job forwards the Main-built instrument score as renderOffline.instruments (test hooks only).
function svc(seen: Record<string, unknown>[]): AudioService {
  let total = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: Record<string, unknown>) => {
      if (r['type'] === 'renderOffline') {
        seen.push(r)
        total = r['lengthSamples'] as number
        return { ok: true, result: { channels: 2, bitDepth: 16, totalFrames: total } }
      }
      if (r['type'] === 'renderPull') {
        const data = Buffer.alloc(total * 4).toString('base64')
        return { ok: true, result: { frames: total, data, done: true, peak: 0.5, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}

const base = { title: 't', sampleRate: 48000, startSample: 0, lengthSamples: 100, request: { range: { kind: 'all' as const, tailSeconds: 0 }, bitDepth: 16 as const, dither: 'none' as const }, prepare: async () => ({ ok: true, missing: [], failed: [] }) }
const instruments = { tracks: [{ id: 'trk1', track: 1 }], score: [{ sample: 0, track: 1, eventId: 0, kind: 'noteOn' as const, channel: 0, number: 60, value: 100 }] }

test('render job forwards instruments only when given, and a protected destination holds no plaintext', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rinst-'))
  try {
    const seen: Record<string, unknown>[] = []
    const jobs = new AudioRenderJobs(svc(seen))
    const plain = path.join(dir, 'a.wav')
    assert.ok(jobs.add({ ...base, file: plain, openSink: () => plainSink(plain) }).ok)
    await jobs.idle()
    const enc = path.join(dir, 'b.mmenc')
    const key = randomBytes(32)
    assert.ok(jobs.add({ ...base, file: enc, instruments, openSink: () => encryptedSink(enc, key, randomBytes(16)) }).ok)
    await jobs.idle()
    assert.equal(seen.length, 2)
    assert.equal('instruments' in seen[0]!, false)
    assert.deepEqual(seen[1]!['instruments'], instruments)
    assert.equal((await readFile(plain)).subarray(0, 4).toString('latin1'), 'RIFF')
    const raw = await readFile(enc)
    assert.equal(raw.subarray(0, 6).toString('latin1'), 'MMENC2')
    assert.equal(raw.includes(Buffer.from('RIFF')), false)
    assert.deepEqual((await readdir(dir)).sort(), ['a.wav', 'b.mmenc'], 'no .part leftovers')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// DAW-D18: a score whose instrument tracks are all silenced (audio-track stem, soloed audio track, all MIDI muted) has no tracks.
// The service refuses an empty instrument list ("invalid instruments"), so the job renders the audio only and never attaches samples.
test('an instrument score with no tracks renders audio only instead of failing', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rnone-'))
  try {
    const seen: Record<string, unknown>[] = []
    const order: string[] = []
    const jobs = new AudioRenderJobs(svc(seen))
    const f = path.join(dir, 'stem.wav')
    const samples = { attach: async () => { order.push('attach'); return { ok: true as const, tracks: [] as never } }, release: async () => { order.push('release') } }
    assert.ok(jobs.add({ ...base, file: f, instruments: { tracks: [], score: instruments.score }, samples, openSink: () => plainSink(f) }).ok)
    await jobs.idle()
    assert.equal(jobs.list().at(-1)?.status, 'done')
    assert.equal(seen.length, 1)
    assert.equal('instruments' in seen[0]!, false, 'no empty instrument list is sent')
    assert.deepEqual(order, [], 'nothing to attach or release')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// DAW-D10 cp4d-3d: sampler tracks get their handles after prepare, and the samples are released after the render (also on failure).
test('render job attaches sampler handles after prepare and releases them, even when attach fails', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rsamp-'))
  try {
    const seen: Record<string, unknown>[] = []
    const order: string[] = []
    const jobs = new AudioRenderJobs(svc(seen))
    const f1 = path.join(dir, 's1.wav')
    const withSamples = {
      attach: async (t: typeof instruments.tracks) => { order.push('attach'); return { ok: true as const, tracks: t.map((x) => ({ ...x, sampler: { zones: [{ clip: 0x10000000 }] } })) as never } },
      release: async () => { order.push('release') }
    }
    assert.ok(jobs.add({ ...base, prepare: async () => { order.push('prepare'); return { ok: true, missing: [], failed: [] } }, file: f1, instruments, samples: withSamples, openSink: () => plainSink(f1) }).ok)
    await jobs.idle()
    assert.deepEqual(order, ['prepare', 'attach', 'release'])
    const sent = seen[0]!['instruments'] as { tracks: { sampler?: unknown }[] }
    assert.ok(sent.tracks[0]!.sampler)
    const f2 = path.join(dir, 's2.wav')
    const failing = { attach: async () => ({ ok: false as const, error: 'A sample could not be loaded: x' }), release: async () => { order.push('release2') } }
    assert.ok(jobs.add({ ...base, file: f2, instruments, samples: failing, openSink: () => plainSink(f2) }).ok)
    await jobs.idle()
    assert.equal(seen.length, 1, 'no render started')
    assert.equal(order.at(-1), 'release2')
    assert.equal(jobs.list().at(-1)?.status, 'failed')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

// DAW-D10b cp1 (QA rec 3): cancel while samples load, then retry. Each attempt releases what it attached, in order, and the retry renders.
test('cancel during attach releases that attempt before a retry attaches again', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-rcan-'))
  try {
    const seen: Record<string, unknown>[] = []
    const order: string[] = []
    let n = 0
    let gate!: () => void
    const held = new Promise<void>((r) => { gate = r })
    const samples = {
      attach: async (t: typeof instruments.tracks) => {
        const attempt = ++n
        order.push(`attach${attempt}`)
        if (attempt === 1) await held
        return { ok: true as const, tracks: t.map((x) => ({ ...x, sampler: { zones: [{ clip: 0x10000000 + attempt }] } })) as never }
      },
      release: async () => { order.push(`release${n}`) }
    }
    const f = path.join(dir, 'c.wav')
    const jobs = new AudioRenderJobs(svc(seen))
    const added = jobs.add({ ...base, file: f, instruments, samples, openSink: () => plainSink(f) })
    assert.ok(added.ok)
    if (!added.ok) return
    await new Promise((r) => setTimeout(r, 20))
    assert.ok(jobs.cancel(added.id))
    gate()
    await jobs.idle()
    assert.equal(jobs.list().at(-1)?.status, 'cancelled')
    assert.equal(seen.length, 0, 'a cancelled attempt never starts rendering')
    assert.deepEqual(order, ['attach1', 'release1'])
    assert.ok(jobs.retry(added.id))
    await jobs.idle()
    assert.deepEqual(order, ['attach1', 'release1', 'attach2', 'release2'])
    assert.equal(seen.length, 1)
    assert.equal(jobs.list().at(-1)?.status, 'done')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
