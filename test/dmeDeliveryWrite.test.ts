import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { emptyMusicSection, type MusicClip, type MusicSection, type MusicTrack } from '../src/shared/music/model'
import { planDmeDelivery } from '../src/shared/music/dmeDelivery'
import { AudioRenderJobs, encryptedSink, plainSink, type RenderJobParams } from '../src/main/audioRender'
import { decryptChunked } from '../src/main/chunked'
import { writeDmeManifest } from '../src/main/dmeManifest'
import type { AudioService } from '../src/main/audioService'

const clip = (id: string): MusicClip => ({ id, media: { kind: 'music', id: `m-${id}` }, sourceStart: 0, length: 48000, start: 0, anchor: 'time', gainDb: 0, fadeIn: 0, fadeOut: 0 }) as unknown as MusicClip
const track = (id: string, name: string): MusicTrack => ({ id, type: 'audio', name, gainDb: 0, pan: 0, mute: false, solo: false, clips: [clip(`c-${id}`)] })
const section = (): MusicSection => ({ ...emptyMusicSection(), tracks: [track('a', 'VO'), track('b', 'Score')] })

function service(): AudioService {
  let total = 0
  let sent = 0
  return {
    status: 'ready',
    ensureStarted: async () => true,
    request: async (r: { type: string; lengthSamples?: number }) => {
      if (r.type === 'renderOffline') { total = r.lengthSamples!; sent = 0; return { ok: true, result: { channels: 2, bitDepth: 24, totalFrames: total } } }
      if (r.type === 'renderPull') {
        const n = Math.min(100, total - sent)
        sent += n
        return { ok: true, result: { frames: n, data: Buffer.alloc(n * 6, 7).toString('base64'), done: sent >= total, peak: 0.5, floatHash: 'h' } }
      }
      return { ok: true, result: {} }
    }
  } as unknown as AudioService
}
const prepare = async () => ({ ok: true, missing: [] as string[], failed: [] as [] })
const job = (target: string, openSink: RenderJobParams['openSink']): RenderJobParams => ({
  title: path.basename(target), file: target, request: { range: { kind: 'all', tailSeconds: 0 }, bitDepth: 24, dither: 'none' }, sampleRate: 48000, startSample: 0, lengthSamples: 1000, prepare, openSink
})
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')

test('plain delivery: the manifest lands next to the stems with the real size and SHA-256 of each file', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-dme-'))
  try {
    const plan = planDmeDelivery(section(), 'Show', 'wav')
    const files: Record<string, string> = {}
    const items = plan.stems.map((s) => { const t = path.join(dir, s.file); files[s.file] = t; return job(t, () => plainSink(t)) })
    const jobs = new AudioRenderJobs(service())
    const r = jobs.addBatch(items, async () => {
      await writeDmeManifest({ folder: dir, plan, files, sealed: false, meta: { title: 'Show', sampleRate: 48000, format: 'WAV 24-bit' }, openSink: (t) => plainSink(t) })
    })
    assert.ok(r.ok)
    await jobs.idle()
    assert.equal(jobs.list().every((j) => j.status === 'done' && !j.warnings), true)
    const names = (await readdir(dir)).sort()
    assert.deepEqual(names, [...plan.stems.map((s) => s.file), plan.manifestFile].sort())
    const m = JSON.parse(await readFile(path.join(dir, plan.manifestFile), 'utf8'))
    assert.equal(m.version, 1)
    assert.equal(m.files.length, 2)
    for (const f of m.files) {
      const bytes = await readFile(path.join(dir, f.file))
      assert.equal(f.bytes, bytes.length)
      assert.equal(f.sha256, sha(bytes))
    }
    assert.deepEqual(m.missingRoles, ['effects'])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('protected delivery: the manifest is MMENC2 (.mmenc) and its JSON is nowhere on disk in the clear', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-dme-'))
  try {
    const key = randomBytes(32)
    const domain = randomBytes(16)
    const plan = planDmeDelivery(section(), 'Show', 'wav')
    const files: Record<string, string> = {}
    const items = plan.stems.map((s) => { const t = path.join(dir, s.file + '.mmenc'); files[s.file] = t; return job(t, () => encryptedSink(t, key, domain)) })
    const jobs = new AudioRenderJobs(service())
    jobs.addBatch(items, async () => {
      await writeDmeManifest({ folder: dir, plan, files, sealed: true, meta: { title: 'Show', sampleRate: 48000, format: 'WAV 24-bit' }, openSink: (t) => encryptedSink(t, key, domain) })
    })
    await jobs.idle()
    const target = path.join(dir, plan.manifestFile + '.mmenc')
    assert.deepEqual((await readdir(dir)).includes(plan.manifestFile), false, 'no plain manifest')
    const raw = await readFile(target)
    assert.equal(raw.includes(Buffer.from('"sha256"')), false)
    const m = JSON.parse(decryptChunked(key, raw).toString('utf8'))
    const first = await readFile(files[plan.stems[0]!.file]!)
    assert.equal(m.files[0].sha256, sha(first), 'the checksum is of the sealed file as delivered')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('a cancelled or failed batch writes no manifest, and a failing manifest only adds a warning', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'mm-dme-'))
  try {
    const plan = planDmeDelivery(section(), 'Show', 'wav')
    let called = 0
    const bad = async () => ({ ok: false, missing: [] as string[], failed: [] as [] })
    const f = new AudioRenderJobs(service())
    f.addBatch(plan.stems.map((s, i) => ({ ...job(path.join(dir, s.file), () => plainSink(path.join(dir, s.file))), ...(i === 1 ? { prepare: bad } : {}) })), async () => { called++ })
    await f.idle()
    assert.equal(called, 0)
    assert.equal((await readdir(dir)).includes(plan.manifestFile), false)
    const w = new AudioRenderJobs(service())
    const dir2 = await mkdtemp(path.join(os.tmpdir(), 'mm-dme-'))
    w.addBatch(plan.stems.map((s) => job(path.join(dir2, s.file), () => plainSink(path.join(dir2, s.file)))), async () => { throw new Error('disk full') })
    await w.idle()
    assert.deepEqual(w.list().map((j) => j.status), ['done', 'done'])
    assert.ok(w.list().at(-1)!.warnings?.[0]?.includes('disk full'))
    await rm(dir2, { recursive: true, force: true })
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
