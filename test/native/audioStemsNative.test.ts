// DAW-D17d checkpoint 1: REAL native service null test for stems. Two audio tracks with known signals and one aux send; the mix and each
// stem (stemSection + sectionToGraph, as audio:render:start does) are rendered at 24 bit with no dither; the sum of the stems must equal
// the mix within 1 LSB. Run with `npm run test:native` after `npm run build:native`. Skipped when the binary is missing.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { AudioRenderJobs, encryptedSink, plainSink, type MediaPrep, type RenderJobParams } from '../../src/main/audioRender'
import { decryptChunked } from '../../src/main/chunked'
import { AudioService, devServiceBinaryPath, nativeServiceOptions } from '../../src/main/audioService'
import { sectionToGraph, mediaKey } from '../../src/shared/audioPlayback'
import { planStems, stemSection } from '../../src/shared/audioRender'
import { encodeClipChunk } from '../../src/shared/audioStream'
import { emptyMusicSection, type MusicSection } from '../../src/shared/music/model'
import { INSERT_PARAMS, newInsert } from '../../src/shared/audioInserts'
import { stemKeyPlan, type StemKeyOnly } from '../../src/shared/music/stemsKey'

const opts = nativeServiceOptions([devServiceBinaryPath(process.cwd())], fs.existsSync)
const skip = opts ? false : 'native binary not built (npm run build:native)'
const SR = 48000
const N = 20000
const f = Math.fround

async function req(svc: AudioService, r: Parameters<AudioService['request']>[0]) {
  const reply = await svc.request(r)
  assert.ok(reply.ok, reply.ok ? '' : `${r.type}: ${reply.error}`)
}

async function load(svc: AudioService, handle: number, pcm: Float32Array) {
  const frames = pcm.length / 2
  await req(svc, { type: 'loadClip', handle, sampleRate: SR, frames })
  for (let off = 0; off < frames; off += 4096) {
    const n = Math.min(4096, frames - off)
    assert.equal(svc.sendBinary(encodeClipChunk(handle, off, pcm.subarray(off * 2, (off + n) * 2))), true)
  }
  await req(svc, { type: 'endClip', handle, frames })
}

function tone(freq: number, amp: number): Float32Array {
  const a = new Float32Array(N * 2)
  for (let i = 0; i < N; i++) {
    a[2 * i] = f(Math.sin((i * freq * 2 * Math.PI) / SR) * amp + 0.0007)
    a[2 * i + 1] = f(Math.sin((i * freq * 1.5 * Math.PI) / SR) * amp * 0.9 - 0.0003)
  }
  return a
}

function pcm24(file: string): Int32Array {
  const b = fs.readFileSync(file)
  let p = 12
  while (p + 8 <= b.length) {
    const id = b.toString('latin1', p, p + 4)
    const len = b.readUInt32LE(p + 4)
    if (id === 'data') {
      const out = new Int32Array(len / 3)
      for (let i = 0; i < out.length; i++) out[i] = b.readIntLE(p + 8 + i * 3, 3)
      return out
    }
    p += 8 + len
  }
  throw new Error('no data chunk')
}

const track = (id: string, name: string, media: string, extra: Record<string, unknown> = {}): never =>
  ({ id, type: 'audio', name, gainDb: -3, pan: id === 'a' ? -0.4 : 0.5, mute: false, solo: false, clips: [{ id: `c-${id}`, media: { kind: 'music', id: media }, sourceStart: 0, length: N, start: 0, anchor: 'time', gainDb: 0, fadeIn: 0, fadeOut: 0 }], ...extra }) as never

// DAW-D17d checkpoint 2: a protected stems batch (as audio:render:start builds it) leaves only `.mmenc` files, no plaintext file or temp
// ever appears in the folder, and each decrypts (with the domain key only) to exactly the plain stem.
test('protected stems: only encrypted files ever exist; each decrypts to the plain stem', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stems-prot-'))
  const plainDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stems-plain-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    await load(svc, 1, tone(440, 0.4))
    await load(svc, 2, tone(660, 0.3))
    const section: MusicSection = emptyMusicSection(SR)
    section.tracks = [track('a', 'Low', 'm1'), track('b', 'High', 'm2')]
    const handles: Record<string, number> = { [mediaKey({ kind: 'music', id: 'm1' })]: 1, [mediaKey({ kind: 'music', id: 'm2' })]: 2 }
    const jobs = new AudioRenderJobs(svc)
    const ok = async (): Promise<MediaPrep> => ({ ok: true, missing: [], failed: [] })
    const key = Buffer.alloc(32, 7)
    const domain = Buffer.alloc(16, 9)
    const plan = planStems(section, 'Mix', 'wav')
    const item = (target: string, trackIds: string[], sink: () => ReturnType<RenderJobParams['openSink']>): RenderJobParams => {
      const g = sectionToGraph(stemSection(section, trackIds), (k) => handles[k])
      assert.ok(g.ok)
      return {
        title: 'Stem', file: target, sampleRate: SR, startSample: 0, lengthSamples: N,
        request: { range: { kind: 'selection', start: 0, end: N }, bitDepth: 24, dither: 'none' },
        prepare: async () => { await req(svc, { type: 'setGraph', graph: g.value }); return ok() },
        openSink: sink
      }
    }
    const done = async (batch: RenderJobParams[]): Promise<void> => {
      const r = jobs.addBatch(batch)
      assert.ok(r.ok, r.ok ? '' : r.error)
      await jobs.idle()
      for (const id of (r as { ids: string[] }).ids) assert.equal(jobs.list().find((j) => j.id === id)!.status, 'done')
    }
    const plainFiles = plan.map((it) => path.join(plainDir, it.file))
    await done(plan.map((it, i) => item(plainFiles[i]!, it.trackIds, () => plainSink(plainFiles[i]!))))
    const targets = plan.map((it) => path.join(dir, `${it.file}.mmenc`))
    const seen = new Set<string>()
    const watch = setInterval(() => fs.readdirSync(dir).forEach((n) => seen.add(n)), 2)
    await done(plan.map((it, i) => item(targets[i]!, it.trackIds, () => encryptedSink(targets[i]!, key, domain))))
    clearInterval(watch)
    fs.readdirSync(dir).forEach((n) => seen.add(n))
    const names = fs.readdirSync(dir).sort()
    assert.deepEqual(names, plan.map((it) => `${it.file}.mmenc`).sort(), 'only the encrypted stems remain')
    for (const n of seen) assert.ok(n.endsWith('.mmenc') || n.endsWith('.mmenc.part'), `unexpected file seen while rendering: ${n}`)
    for (let i = 0; i < plan.length; i++) {
      const enc = fs.readFileSync(targets[i]!)
      assert.equal(enc.toString('latin1', 0, 6), 'MMENC2')
      assert.equal(enc.includes(Buffer.from('RIFF')), false, 'no plaintext header')
      assert.deepEqual(decryptChunked(key, enc), fs.readFileSync(plainFiles[i]!), `stem ${i + 1} decrypts to the plain stem`)
      assert.throws(() => decryptChunked(Buffer.alloc(32, 8), enc), 'a different key cannot decrypt')
    }
    console.log(`protected stems: ${names.length} files, all .mmenc; files seen while rendering: ${[...seen].sort().join(', ')}`)
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
    fs.rmSync(plainDir, { recursive: true, force: true })
  }
})

test('stems null test: stems sum to the mix within 1 LSB (two audio tracks, one aux send)', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stems-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    await load(svc, 1, tone(440, 0.4))
    await load(svc, 2, tone(660, 0.3))
    const section: MusicSection = emptyMusicSection(SR)
    section.tracks = [
      track('a', 'Low', 'm1', { sends: [{ id: 's1', to: 'fx', level: -6, post: true }] }),
      track('b', 'High', 'm2', { sends: [{ id: 's2', to: 'fx', level: -9, post: false }] }),
      { id: 'fx', type: 'aux', name: 'Return', gainDb: 0, pan: 0, mute: false, solo: false } as never
    ]
    const handles: Record<string, number> = { [mediaKey({ kind: 'music', id: 'm1' })]: 1, [mediaKey({ kind: 'music', id: 'm2' })]: 2 }
    const jobs = new AudioRenderJobs(svc)
    const ok = async (): Promise<MediaPrep> => ({ ok: true, missing: [], failed: [] })
    const render = async (name: string, sec: MusicSection): Promise<Int32Array> => {
      const g = sectionToGraph(sec, (k) => handles[k])
      assert.ok(g.ok, g.ok ? '' : g.error)
      const file = path.join(dir, name)
      const r = jobs.add({
        title: name, file, sampleRate: SR, startSample: 0, lengthSamples: N,
        request: { range: { kind: 'selection', start: 0, end: N }, bitDepth: 24, dither: 'none' },
        prepare: async () => { await req(svc, { type: 'setGraph', graph: g.value }); return ok() },
        openSink: () => plainSink(file)
      })
      assert.ok(r.ok, r.ok ? '' : r.error)
      await jobs.idle()
      const st = jobs.list().find((j) => j.id === (r as { id: string }).id)!
      assert.equal(st.status, 'done', st.error ?? '')
      return pcm24(file)
    }
    const mix = await render('mix.wav', section)
    const plan = planStems(section, 'Mix', 'wav')
    assert.deepEqual(plan.map((p) => p.trackIds), [['a'], ['b']])
    const stems: Int32Array[] = []
    for (const it of plan) stems.push(await render(it.file, stemSection(section, it.trackIds)))
    assert.equal(mix.length, N * 2)
    let max = 0, peakMix = 0
    for (let i = 0; i < mix.length; i++) {
      peakMix = Math.max(peakMix, Math.abs(mix[i]!))
      max = Math.max(max, Math.abs(stems[0]![i]! + stems[1]![i]! - mix[i]!))
    }
    assert.ok(peakMix > 100000, 'the mix is not silent')
    for (const s of stems) assert.ok(s.some((v) => Math.abs(v) > 1000), 'each stem has sound')
    console.log(`stems null test: max |sum(stems) - mix| = ${max} LSB (24-bit), mix peak ${peakMix}`)
    assert.ok(max <= 1, `stems sum differs from the mix by ${max} LSB`)
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

// R12b-strip-sidechain-finish cp1: 'b' keys a compressor on 'a'. The stems (stemKeyPlan, as audio:render:start builds them:
// 'b' plays key-only in the stem of 'a') still sum to the mix within 1 LSB; a plain-solo stem of 'a' would not be ducked.
test('keyed stems null test: the stem of the keyed track is ducked as in the mix; stems sum to the mix within 1 LSB', { skip, timeout: 60000 }, async () => {
  const svc = new AudioService({ ...opts!, args: [...(opts!.args ?? []), '--test-hooks'], startTimeoutMs: 15000, backoffBaseMs: 100, eventCoalesceMs: 5 })
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mm-stems-key-'))
  try {
    assert.equal(await svc.ensureStarted(), true)
    await load(svc, 1, tone(440, 0.4))
    await load(svc, 2, tone(660, 0.3))
    const P = INSERT_PARAMS.compressor.map((p) => p.key)
    const comp = newInsert('c1', 'compressor')
    comp.params[P.indexOf('threshold')] = -30
    comp.params[P.indexOf('ratio')] = 8
    comp.params[P.indexOf('keySource')] = 1
    const section: MusicSection = emptyMusicSection(SR)
    section.tracks = [track('a', 'Music', 'm1', { inserts: [{ ...comp, keyFrom: 'b' }] }), track('b', 'Voice', 'm2', { sends: [{ id: 's2', to: 'fx', level: -9, post: true }] }),
      { id: 'fx', type: 'aux', name: 'Return', gainDb: 0, pan: 0, mute: false, solo: false } as never]
    const handles: Record<string, number> = { [mediaKey({ kind: 'music', id: 'm1' })]: 1, [mediaKey({ kind: 'music', id: 'm2' })]: 2 }
    const jobs = new AudioRenderJobs(svc)
    const ok = async (): Promise<MediaPrep> => ({ ok: true, missing: [], failed: [] })
    const render = async (name: string, sec: MusicSection, keyOnly: StemKeyOnly | null = null): Promise<Int32Array> => {
      const g = sectionToGraph(sec, (k) => handles[k], undefined, keyOnly)
      assert.ok(g.ok, g.ok ? '' : g.error)
      const file = path.join(dir, name)
      const r = jobs.add({
        title: name, file, sampleRate: SR, startSample: 0, lengthSamples: N,
        request: { range: { kind: 'selection', start: 0, end: N }, bitDepth: 24, dither: 'none' },
        prepare: async () => { await req(svc, { type: 'setGraph', graph: g.value }); return ok() },
        openSink: () => plainSink(file)
      })
      assert.ok(r.ok, r.ok ? '' : r.error)
      await jobs.idle()
      const st = jobs.list().find((j) => j.id === (r as { id: string }).id)!
      assert.equal(st.status, 'done', st.error ?? '')
      return pcm24(file)
    }
    const mix = await render('mix.wav', section)
    const plan = planStems(section, 'Mix', 'wav')
    assert.deepEqual(plan.map((p) => p.trackIds), [['a'], ['b']])
    const stems: Int32Array[] = []
    for (const it of plan) {
      const kp = stemKeyPlan(section, it.trackIds)
      stems.push(await render(it.file, kp.section, kp.keyOnly))
    }
    assert.ok(stemKeyPlan(section, ['a']).keyOnly?.play.has('b'), 'the voice is key-only in the music stem')
    const unkeyed = await render('plain-a.wav', stemSection(section, ['a']))
    let max = 0
    for (let i = 0; i < mix.length; i++) max = Math.max(max, Math.abs(stems[0]![i]! + stems[1]![i]! - mix[i]!))
    const rms = (x: Int32Array): number => Math.sqrt(x.reduce((q, v) => q + v * v, 0) / x.length)
    const duck = 20 * Math.log10(rms(unkeyed) / rms(stems[0]!))
    console.log(`keyed stems null test: max |sum(stems) - mix| = ${max} LSB; music stem ducked ${duck.toFixed(2)} dB vs a plain-solo stem`)
    assert.ok(max <= 1, `keyed stems sum differs from the mix by ${max} LSB`)
    assert.ok(duck > 6, 'the music stem is ducked by the key-only voice')
  } finally {
    await svc.stop()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})
